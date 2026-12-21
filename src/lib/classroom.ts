import "server-only";

import { createClient } from "@/lib/supabase/server";

/**
 * Datos y reglas del aula virtual de una clase (class_sessions). La base decide quién es miembro
 * (RLS y get_live_room_access); aquí solo se arma lo que necesita la página y el horario de entrada.
 */

type Row = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  status: string;
  meeting_url: string | null;
  teacher_id: string | null;
  student_id: string | null;
  course: { title: string; teacher_id: string | null } | null;
  teacher: { name: string } | null;
};

export type ClassroomInfo = {
  id: string;
  title: string;
  courseTitle: string | null;
  teacherId: string | null;
  teacherName: string | null;
  startsAt: string;
  endsAt: string;
  status: string;
  meetingUrl: string | null;
  oneToOne: boolean;
  me: { id: string; name: string; role: string };
  isTeacher: boolean;
};

/** Minutos antes del inicio en que se abre el aula y minutos después del final en que se cierra. */
const OPENS_BEFORE = { teacher: 30, student: 15 };
const CLOSES_AFTER = { teacher: 90, student: 30 };
const MIN = 60_000;

export type ClassroomWindow =
  "early" | "open" | "late" | "cancelled" | "completed";

export function classroomWindow(
  info: Pick<ClassroomInfo, "startsAt" | "endsAt" | "status" | "isTeacher">,
  now: number,
) {
  if (info.status === "cancelled")
    return { state: "cancelled" as const, opensAt: 0 };
  if (info.status === "completed")
    return { state: "completed" as const, opensAt: 0 };
  const who = info.isTeacher ? "teacher" : "student";
  const opensAt = new Date(info.startsAt).getTime() - OPENS_BEFORE[who] * MIN;
  const closesAt = new Date(info.endsAt).getTime() + CLOSES_AFTER[who] * MIN;
  const state: ClassroomWindow =
    now < opensAt ? "early" : now > closesAt ? "late" : "open";
  return { state, opensAt };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Clase y usuario actual. `null` si no hay sesión (`reason: "auth"`) o si la clase no existe o no es
 * suya (`reason: "missing"`): la base no le deja leerla.
 */
export async function loadClassroom(sessionId: string) {
  const supabase = await createClient();
  if (!UUID.test(sessionId))
    return { supabase, info: null, reason: "missing" as const };
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { supabase, info: null, reason: "auth" as const };

  const [{ data: me }, { data: row }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id,name,role,is_active")
      .eq("id", userId)
      .maybeSingle<{
        id: string;
        name: string;
        role: string;
        is_active: boolean;
      }>(),
    supabase
      .from("class_sessions")
      .select(
        "id,title,starts_at,ends_at,status,meeting_url,teacher_id,student_id,course:courses!fk_class_sessions_course_id(title,teacher_id),teacher:profiles!fk_class_sessions_teacher_id(name)",
      )
      .eq("id", sessionId)
      .maybeSingle<Row>(),
  ]);
  if (!me?.is_active || !row)
    return { supabase, info: null, reason: "missing" as const };

  const teacherId = row.teacher_id ?? row.course?.teacher_id ?? null;
  const info: ClassroomInfo = {
    id: row.id,
    title: row.title,
    courseTitle: row.course?.title ?? null,
    teacherId,
    teacherName: row.teacher?.name ?? null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    meetingUrl: row.meeting_url,
    oneToOne: Boolean(row.student_id),
    me: { id: me.id, name: me.name, role: me.role },
    isTeacher:
      me.role === "admin" || (teacherId !== null && teacherId === me.id),
  };
  return { supabase, info, reason: null };
}

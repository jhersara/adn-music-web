import { joinHref } from "@/lib/classroom-link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Agenda } from "@/components/calendar/agenda";
import { NoCourses } from "@/components/teacher/course-picker";
import { addDays, dayKey, dayStartIso, minutesOfDay } from "@/lib/calendar";
import {
  addMonths,
  monthCells,
  toneAt,
  type AgendaCourse,
  type AgendaEvent,
} from "@/lib/agenda";
import { activeStudents, teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = {
  title: "Calendario",
  robots: { index: false },
};

type Session = {
  id: string;
  course_id: string | null;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  student_id: string | null;
  meeting_url: string | null;
  location: string | null;
  student: { name: string } | null;
};
type Task = { id: string; title: string; due_at: string; course_id: string };

const nowMs = () => Date.now();
const SESSION_COLUMNS =
  "id,course_id,title,description,starts_at,ends_at,status,student_id,meeting_url,location,student:profiles!fk_class_sessions_student_id(name)";
const STATUS = {
  scheduled: "programada",
  completed: "dada",
  cancelled: "cancelada",
} as const;

const toEvent = (s: Session): AgendaEvent => ({
  id: `s-${s.id}`,
  ref: s.id,
  day: dayKey(s.starts_at),
  start: minutesOfDay(s.starts_at),
  mins: Math.max(
    15,
    Math.round(
      (new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) /
        60_000,
    ),
  ),
  courseId: s.course_id,
  kind: s.student_id ? "individual" : "grupal",
  title: s.title,
  status: STATUS[s.status as keyof typeof STATUS] ?? "programada",
  student: s.student?.name ?? null,
  link: joinHref(s.id, s.meeting_url),
  location: s.location,
  note: s.description,
  href: `/docente/clases/${s.id}`,
});

const validDay = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

async function Calendar({
  searchParams,
}: {
  searchParams: PageProps<"/docente/calendario">["searchParams"];
}) {
  const sp = await searchParams;
  const { supabase, userId, portal } = await teacherPortal(
    "/docente/calendario",
  );
  if (!portal.courses.length)
    return (
      <NoCourses>
        Todavía no tienes cursos asignados. Cuando la academia te asigne uno,
        aquí podrás programar sus clases.
      </NoCourses>
    );

  const now = nowMs();
  const nowIso = new Date(now).toISOString();
  const focus = validDay(sp.fecha) ? sp.fecha : dayKey(now);
  // Se traen tres meses (el anterior, el elegido y el siguiente) para moverse sin esperar.
  const loaded = {
    from: monthCells(addMonths(focus, -1))[0],
    to: addDays(monthCells(addMonths(focus, 1))[41], 1),
  };
  const from = dayStartIso(loaded.from);
  const to = dayStartIso(loaded.to);
  const courseIds = portal.courses.map((c) => c.id);

  const [sessions, tasks, unmarked, next] = await Promise.all([
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .eq("teacher_id", userId)
      .gte("starts_at", from)
      .lt("starts_at", to)
      .order("starts_at")
      .limit(1000)
      .returns<Session[]>(),
    supabase
      .from("assignments")
      .select("id,title,due_at,course_id")
      .in("course_id", courseIds)
      .eq("status", "published")
      .gte("due_at", from)
      .lt("due_at", to)
      .limit(300)
      .returns<Task[]>(),
    // Clases que ya pasaron sin marcarse, aunque estén fuera de estos meses.
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .eq("teacher_id", userId)
      .eq("status", "scheduled")
      .lt("ends_at", nowIso)
      .order("starts_at", { ascending: false })
      .limit(30)
      .returns<Session[]>(),
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .eq("teacher_id", userId)
      .eq("status", "scheduled")
      .gte("starts_at", nowIso)
      .order("starts_at")
      .limit(1)
      .returns<Session[]>(),
  ]);

  const enrolled = activeStudents(portal);
  const courses: AgendaCourse[] = portal.courses.map((c, i) => ({
    id: c.id,
    title: c.title,
    tone: toneAt(i),
    students: enrolled.filter((s) => s.courseId === c.id).map((s) => s.name),
  }));

  const byId = new Map<string, AgendaEvent>();
  for (const s of [...(sessions.data ?? []), ...(unmarked.data ?? [])])
    byId.set(s.id, toEvent(s));
  const events: AgendaEvent[] = [
    ...byId.values(),
    ...(tasks.data ?? []).map((t): AgendaEvent => ({
      id: `t-${t.id}`,
      ref: t.id,
      day: dayKey(t.due_at),
      start: minutesOfDay(t.due_at),
      mins: 0,
      courseId: t.course_id,
      kind: "entrega",
      title: t.title,
      status: "programada",
      href: `/docente/tareas/${t.id}`,
    })),
  ];
  const nextRow = next.data?.[0];

  return (
    <Agenda
      key={focus}
      courses={courses}
      students={enrolled}
      events={events}
      next={nextRow ? toEvent(nextRow) : null}
      focus={focus}
      loaded={loaded}
      nowMs={now}
    />
  );
}

export default function TeacherCalendarPage({
  searchParams,
}: PageProps<"/docente/calendario">) {
  return (
    <>
      <h1 className="sr-only">Calendario</h1>
      <Suspense
        fallback={
          <div className="h-[32rem] animate-pulse rounded-3xl bg-surface" />
        }
      >
        <Calendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/panel";

export type Grade = { id: string; title: string; score: number; maxScore: number; notes: string | null; date: string };
export type TeacherEnrollment = {
  id: string;
  status: string;
  enrolledAt: string;
  courseId: string;
  student: { id: string; name: string; email: string | null };
  grades: Grade[];
};
export type TeacherCourse = { id: string; title: string; duration: string | null; mode: string | null; status: string };
export type Portal = { courses: TeacherCourse[]; enrollments: TeacherEnrollment[] };

/** Exige una cuenta de maestro activa (los demás roles van a su propio panel) y trae sus cursos y estudiantes. */
export async function teacherPortal(back: string) {
  const ctx = await requireUser(back, "teacher");
  const { data } = await ctx.supabase.rpc("get_teacher_portal_data");
  const portal = (data ?? { courses: [], enrollments: [] }) as Portal;
  return { ...ctx, portal };
}

export const profileMissing = (p: { phone: string | null; address: string | null; city: string | null; country: string | null }) =>
  [
    !p.phone?.trim() && "teléfono",
    !p.address?.trim() && "dirección",
    !p.city?.trim() && "ciudad",
    !p.country?.trim() && "país",
  ].filter(Boolean) as string[];

/** ISO → "AAAA-MM-DDTHH:mm" en hora de Colombia (UTC−5 todo el año), para inputs datetime-local. */
export const bogotaLocal = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 16) : "";

/** Estudiantes activos de los cursos del maestro, para elegir a quién va una clase. */
export const activeStudents = (portal: Portal) =>
  portal.enrollments
    .filter((e) => e.status === "active")
    .map((e) => ({ id: e.student.id, name: e.student.name, courseId: e.courseId }));

/** Módulos activos de un curso, en orden, para elegir a cuál pertenece una tarea. */
export async function courseModules(supabase: SupabaseClient, courseId: string) {
  const { data } = await supabase
    .from("course_modules")
    .select("id,title")
    .eq("course_id", courseId)
    .eq("status", "active")
    .order("sort_order")
    .order("created_at")
    .returns<{ id: string; title: string }[]>();
  return data ?? [];
}

/** Cómo se abren los módulos de un curso y cómo va cada estudiante. La base solo lo entrega a quien gestiona el curso. */
export type CourseAccess = {
  teacherOpens: boolean;
  modules: { id: string; title: string; lessons: number; emptyLessons: number; quiz: boolean; openForAll: boolean }[];
  students: {
    enrollmentId: string;
    name: string;
    status: string;
    lessonsTotal: number;
    lessonsDone: number;
    classesAttended: number;
    missing: string[];
    ready: boolean;
    certificateId: string | null;
    modules: { id: string; open: boolean; wait: "previous" | "teacher" | null; passed: boolean; own: boolean }[];
  }[];
};
export async function courseAccess(supabase: SupabaseClient, courseId: string) {
  const { data, error } = await supabase.rpc("get_course_access", { p_course_id: courseId });
  if (error) console.error("[avance]", error.message);
  return (data as CourseAccess | null) ?? null;
}

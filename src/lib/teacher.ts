import "server-only";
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

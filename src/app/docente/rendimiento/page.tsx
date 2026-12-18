import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Star } from "lucide-react";
import { NoCourses } from "@/components/teacher/course-picker";
import { teacherPortal, type TeacherEnrollment } from "@/lib/teacher";
import { getPublicTeacher } from "@/lib/teachers-public";

export const metadata: Metadata = { title: "Rendimiento", robots: { index: false } };

type Session = { id: string; course_id: string | null; status: string; starts_at: string };
type Attendance = { session_id: string; student_id: string; status: string };
type Sub = { status: string; assignment: { course_id: string } | null };

const nowMs = () => Date.now();
const pct = (n: number | null) => (n == null ? "—" : `${Math.round(n)} %`);

/** Promedio de notas de una matrícula, en porcentaje. */
function gradeAvg(e: TeacherEnrollment) {
  const valid = e.grades.filter((g) => Number(g.maxScore) > 0);
  if (!valid.length) return null;
  return (valid.reduce((acc, g) => acc + Number(g.score) / Number(g.maxScore), 0) / valid.length) * 100;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-ink-soft p-5">
      <p className="text-xs font-bold tracking-[0.12em] text-muted uppercase">{label}</p>
      <p className="display mt-2 text-[2.25rem] tabular-nums">{value}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

async function Performance() {
  const { supabase, userId, portal } = await teacherPortal("/docente/rendimiento");
  if (!portal.courses.length) return <NoCourses>Todavía no tienes cursos asignados. Aquí verás cómo avanzan tus estudiantes.</NoCourses>;

  const since = new Date(nowMs() - 180 * 24 * 60 * 60 * 1000).toISOString();
  const monthAgo = nowMs() - 30 * 24 * 60 * 60 * 1000;
  const [{ data: sessions }, { data: subs }, publicData] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id,course_id,status,starts_at")
      .eq("teacher_id", userId)
      .gte("starts_at", since)
      .returns<Session[]>(),
    supabase
      .from("assignment_submissions")
      .select("status,assignment:assignments!inner(course_id)")
      .in("assignment.course_id", portal.courses.map((c) => c.id))
      .returns<Sub[]>(),
    getPublicTeacher(userId),
  ]);
  const given = (sessions ?? []).filter((s) => s.status === "completed");
  const { data: att } = given.length
    ? await supabase.from("attendances").select("session_id,student_id,status").in("session_id", given.map((s) => s.id)).returns<Attendance[]>()
    : { data: [] as Attendance[] };

  const attended = (a: Attendance) => a.status === "present" || a.status === "late";
  const rate = (list: Attendance[]) => (list.length ? (list.filter(attended).length / list.length) * 100 : null);
  const courseOf = new Map(given.map((s) => [s.id, s.course_id]));

  const active = portal.enrollments.filter((e) => e.status === "active");
  const pending = (subs ?? []).filter((s) => s.status === "submitted" || s.status === "late").length;
  const teacher = publicData?.teacher;
  const reviews = publicData?.reviews ?? [];

  const rows = portal.courses.map((c) => {
    const enr = portal.enrollments.filter((e) => e.courseId === c.id);
    const avgs = enr.map(gradeAvg).filter((v): v is number => v != null);
    return {
      course: c,
      active: enr.filter((e) => e.status === "active").length,
      completed: enr.filter((e) => e.status === "completed").length,
      grade: avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null,
      attendance: rate((att ?? []).filter((a) => courseOf.get(a.session_id) === c.id)),
      pending: (subs ?? []).filter((s) => s.assignment?.course_id === c.id && (s.status === "submitted" || s.status === "late")).length,
    };
  });

  // Estudiantes que necesitan atención: promedio bajo 60 % o asistencia bajo 70 % (con al menos 3 clases).
  const atRisk = active
    .map((e) => {
      const mine = (att ?? []).filter((a) => a.student_id === e.student.id && courseOf.get(a.session_id) === e.courseId);
      return {
        e,
        grade: gradeAvg(e),
        attendance: mine.length >= 3 ? rate(mine) : null,
        course: portal.courses.find((c) => c.id === e.courseId)?.title ?? "",
      };
    })
    .filter((r) => (r.grade != null && r.grade < 60) || (r.attendance != null && r.attendance < 70));

  return (
    <div className="grid gap-14">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Estudiantes activos" value={String(active.length)} hint={`${portal.enrollments.filter((e) => e.status === "completed").length} ya terminaron`} />
        <Stat label="Clases dadas" value={String(given.filter((s) => new Date(s.starts_at).getTime() >= monthAgo).length)} hint="en los últimos 30 días" />
        <Stat label="Asistencia" value={pct(rate(att ?? []))} hint="últimos 6 meses" />
        <Stat
          label="Valoración"
          value={teacher && Number(teacher.rating_count) > 0 ? Number(teacher.rating_average).toFixed(1) : "—"}
          hint={teacher && Number(teacher.rating_count) > 0 ? `${teacher.rating_count} reseñas aprobadas` : "Aún sin reseñas"}
        />
      </div>

      {pending > 0 && (
        <Link href="/docente/tareas" className="flex items-center justify-between rounded-xl border border-brand/40 bg-brand-soft p-4 text-sm">
          <span>
            Tienes <strong>{pending}</strong> {pending === 1 ? "entrega" : "entregas"} por calificar.
          </span>
          <span className="font-bold text-brand">Ir a tareas →</span>
        </Link>
      )}

      <section aria-labelledby="t-cursos">
        <h2 id="t-cursos" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Por curso</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="p-4 font-semibold">Curso</th>
                <th scope="col" className="p-4 text-right font-semibold">Activos</th>
                <th scope="col" className="p-4 text-right font-semibold">Terminaron</th>
                <th scope="col" className="p-4 text-right font-semibold">Promedio de notas</th>
                <th scope="col" className="p-4 text-right font-semibold">Asistencia</th>
                <th scope="col" className="p-4 text-right font-semibold">Por calificar</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.course.id} className="border-b border-line last:border-0">
                  <th scope="row" className="p-4 text-left font-bold">{r.course.title}</th>
                  <td className="p-4 text-right tabular-nums">{r.active}</td>
                  <td className="p-4 text-right tabular-nums">{r.completed}</td>
                  <td className="p-4 text-right tabular-nums">{pct(r.grade)}</td>
                  <td className="p-4 text-right tabular-nums">{pct(r.attendance)}</td>
                  <td className={`p-4 text-right tabular-nums ${r.pending ? "font-bold text-brand" : ""}`}>{r.pending}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-14 lg:grid-cols-2">
        <section aria-labelledby="t-atencion">
          <h2 id="t-atencion" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Necesitan atención</h2>
          {atRisk.length ? (
            <ul className="mt-4 grid gap-2">
              {atRisk.map(({ e, grade, attendance, course }) => (
                <li key={e.id} className="flex items-center justify-between gap-4 rounded-2xl border border-line p-4">
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{e.student.name}</span>
                    <span className="block truncate text-sm text-muted">{course}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs">
                    {grade != null && grade < 60 && <span className="block font-bold text-danger">Notas {pct(grade)}</span>}
                    {attendance != null && attendance < 70 && <span className="block font-bold text-danger">Asistencia {pct(attendance)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">Ningún estudiante está por debajo de 60 % en notas ni de 70 % en asistencia.</p>
          )}
        </section>

        <section aria-labelledby="t-resenas">
          <h2 id="t-resenas" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Últimas reseñas</h2>
          {reviews.length ? (
            <ul className="mt-4 grid gap-3">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-2xl border border-line p-4">
                  <p className="flex gap-0.5" role="img" aria-label={`${r.stars} de 5 estrellas`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} size={14} aria-hidden="true" className={i < r.stars ? "fill-brand text-brand" : "text-line-strong"} />
                    ))}
                  </p>
                  {r.comment && <p className="mt-2 text-sm text-paper/90">“{r.comment}”</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">Las reseñas aparecen aquí cuando la academia aprueba las que dejan tus estudiantes.</p>
          )}
        </section>
      </div>
    </div>
  );
}

export default function TeacherPerformancePage() {
  return (
    <>
      <h1 className="mb-8 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Rendimiento</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" />}>
        <Performance />
      </Suspense>
    </>
  );
}

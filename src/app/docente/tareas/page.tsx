import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CoursePicker, NoCourses, pickCourse } from "@/components/teacher/course-picker";
import { AssignmentForm } from "@/components/teacher/forms";
import { dateTime } from "@/lib/panel";
import { courseModules, teacherPortal } from "@/lib/teacher";
import { ASSIGNMENT_STATUS, SUBMISSION_LABELS } from "@/lib/teacher-labels";

export const metadata: Metadata = { title: "Tareas", robots: { index: false } };

type Assignment = { id: string; title: string; submission_type: string; due_at: string | null; status: string; max_score: number };
type Sub = { assignment_id: string; status: string };

async function Assignments({ searchParams }: { searchParams: PageProps<"/docente/tareas">["searchParams"] }) {
  const [{ supabase, portal }, sp] = await Promise.all([teacherPortal("/docente/tareas"), searchParams]);
  const course = pickCourse(portal.courses, sp.curso);
  if (!course) return <NoCourses>Todavía no tienes cursos asignados. Cuando la academia te asigne uno, aquí podrás dejar tareas.</NoCourses>;

  const [{ data: list }, modules] = await Promise.all([
    supabase
      .from("assignments")
      .select("id,title,submission_type,due_at,status,max_score")
      .eq("course_id", course.id)
      .order("created_at", { ascending: false })
      .returns<Assignment[]>(),
    courseModules(supabase, course.id),
  ]);
  const ids = (list ?? []).map((a) => a.id);
  const { data: subs } = ids.length
    ? await supabase.from("assignment_submissions").select("assignment_id,status").in("assignment_id", ids).returns<Sub[]>()
    : { data: [] as Sub[] };
  const count = (id: string) => {
    const mine = (subs ?? []).filter((s) => s.assignment_id === id);
    return { total: mine.length, pending: mine.filter((s) => s.status === "submitted" || s.status === "late").length };
  };

  return (
    <>
      <CoursePicker courses={portal.courses} current={course.id} base="/docente/tareas" />
      <div className="grid gap-14 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="t-lista">
          <h2 id="t-lista" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Tareas de {course.title}</h2>
          {list?.length ? (
            <ul className="mt-4 grid gap-2">
              {list.map((a) => {
                const c = count(a.id);
                const [label, tone] = ASSIGNMENT_STATUS[a.status] ?? [a.status, "text-muted"];
                return (
                  <li key={a.id}>
                    <Link href={`/docente/tareas/${a.id}`} className="flex items-center justify-between gap-4 rounded-2xl border border-line p-4 transition-colors hover:border-line-strong">
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{a.title}</span>
                        <span className="block text-sm text-muted">
                          {SUBMISSION_LABELS[a.submission_type] ?? a.submission_type}
                          {a.due_at ? ` · entrega hasta ${dateTime(a.due_at)}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-xs font-bold">
                        <span className={`block ${tone}`}>{label}</span>
                        {c.pending > 0 ? (
                          <span className="block text-brand">{c.pending} por calificar</span>
                        ) : (
                          <span className="block text-muted">{c.total} {c.total === 1 ? "entrega" : "entregas"}</span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">Este curso todavía no tiene tareas.</p>
          )}
        </section>
        <section aria-labelledby="t-nueva" className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="t-nueva" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Nueva tarea</h2>
          <div className="mt-4 rounded-2xl border border-line bg-ink-soft p-5">
            <AssignmentForm key={course.id} courseId={course.id} modules={modules} />
          </div>
        </section>
      </div>
    </>
  );
}

export default function TeacherAssignmentsPage({ searchParams }: PageProps<"/docente/tareas">) {
  return (
    <>
      <h1 className="mb-8 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Tareas</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" />}>
        <Assignments searchParams={searchParams} />
      </Suspense>
    </>
  );
}

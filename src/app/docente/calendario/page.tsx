import type { Metadata } from "next";
import { Suspense } from "react";
import { Schedule, Upcoming } from "@/components/calendar/schedule";
import { NoCourses } from "@/components/teacher/course-picker";
import { SessionForm } from "@/components/teacher/forms";
import { calendarRange, dayStartIso, sessionEvent, type CalendarEvent } from "@/lib/calendar";
import { activeStudents, teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = { title: "Calendario", robots: { index: false } };

type Session = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  status: string;
  student_id: string | null;
  course: { title: string } | null;
  student: { name: string } | null;
};
type Task = { id: string; title: string; due_at: string; course: { title: string } | null };

const nowMs = () => Date.now();
const SESSION_COLUMNS =
  "id,title,starts_at,ends_at,status,student_id,course:courses!fk_class_sessions_course_id(title),student:profiles!fk_class_sessions_student_id(name)";

async function Calendar({ searchParams }: { searchParams: PageProps<"/docente/calendario">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, userId, portal } = await teacherPortal("/docente/calendario");
  if (!portal.courses.length) return <NoCourses>Todavía no tienes cursos asignados. Cuando la academia te asigne uno, aquí podrás programar sus clases.</NoCourses>;

  const now = nowMs();
  const range = calendarRange(sp, now);
  const from = dayStartIso(range.from);
  const to = dayStartIso(range.to);
  const courseIds = portal.courses.map((c) => c.id);

  const [sessions, tasks, next] = await Promise.all([
    supabase.from("class_sessions").select(SESSION_COLUMNS).eq("teacher_id", userId).gte("starts_at", from).lt("starts_at", to).order("starts_at").limit(500).returns<Session[]>(),
    supabase
      .from("assignments")
      .select("id,title,due_at,course:courses!fk_assignments_course_id(title)")
      .in("course_id", courseIds)
      .eq("status", "published")
      .gte("due_at", from)
      .lt("due_at", to)
      .limit(200)
      .returns<Task[]>(),
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .eq("teacher_id", userId)
      .eq("status", "scheduled")
      .gte("ends_at", new Date(now).toISOString())
      .order("starts_at")
      .limit(6)
      .returns<Session[]>(),
  ]);

  const toEvent = (s: Session) =>
    sessionEvent(s, now, {
      flagOverdue: true,
      href: `/docente/clases/${s.id}`,
      detail: s.student ? `Individual · ${s.student.name}` : (s.course?.title ?? undefined),
    });
  const events: CalendarEvent[] = [
    ...(sessions.data ?? []).map(toEvent),
    ...(tasks.data ?? []).map((t) => ({
      id: `t-${t.id}`,
      title: `Entrega: ${t.title}`,
      start: t.due_at,
      kind: "task" as const,
      detail: t.course?.title,
      href: `/docente/tareas/${t.id}`,
    })),
  ];
  const overdue = (sessions.data ?? []).filter((s) => s.status === "scheduled" && new Date(s.ends_at).getTime() < now).length;

  return (
    <div className="grid gap-14">
      <div className="grid gap-4">
        <Schedule range={range} events={events} basePath="/docente/calendario" nowMs={now} />
        {overdue > 0 && (
          <p role="status" className="rounded-2xl border border-brand/50 bg-brand-soft p-4 text-sm">
            Tienes {overdue} {overdue === 1 ? "clase que ya pasó y no está marcada" : "clases que ya pasaron y no están marcadas"} como dada (resaltadas con borde naranja). Ábrelas y márcalas para poder reportar la evidencia y cobrar.
          </p>
        )}
      </div>
      <div className="grid gap-14 lg:grid-cols-[1fr_1.1fr]">
        <Upcoming events={(next.data ?? []).map(toEvent)} empty="No tienes clases programadas. Crea la primera con el formulario." title="Tus próximas clases" />
        <section aria-labelledby="t-nueva">
          <h2 id="t-nueva" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Programar clase</h2>
          <p className="mt-2 text-sm text-muted">Tus estudiantes la ven en su panel y en su calendario, con el enlace para entrar.</p>
          <div className="mt-4 rounded-2xl border border-line bg-ink-soft p-5">
            <SessionForm courses={portal.courses} students={activeStudents(portal)} />
          </div>
        </section>
      </div>
    </div>
  );
}

export default function TeacherCalendarPage({ searchParams }: PageProps<"/docente/calendario">) {
  return (
    <>
      <h1 className="mb-8 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Calendario</h1>
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-3xl bg-surface" />}>
        <Calendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}

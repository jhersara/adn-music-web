import type { Metadata } from "next";
import { Suspense } from "react";
import { Schedule, Upcoming } from "@/components/calendar/schedule";
import { calendarRange, dayStartIso, sessionEvent, type CalendarEvent } from "@/lib/calendar";
import { requireUser } from "@/lib/panel";

export const metadata: Metadata = { title: "Mi calendario", robots: { index: false } };

type Session = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  status: string;
  student_id: string | null;
  meeting_url: string | null;
  course: { title: string } | null;
  teacher: { name: string } | null;
};
type Task = { id: string; title: string; due_at: string; course: { title: string } | null };

const nowMs = () => Date.now();
const SESSION_COLUMNS =
  "id,title,starts_at,ends_at,status,student_id,meeting_url,course:courses!fk_class_sessions_course_id(title),teacher:profiles!fk_class_sessions_teacher_id(name)";

async function Calendar({ searchParams }: { searchParams: PageProps<"/panel/calendario">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, userId } = await requireUser("/panel/calendario");
  const now = nowMs();
  const range = calendarRange(sp, now);
  const from = dayStartIso(range.from);
  const to = dayStartIso(range.to);

  // La base solo devuelve las clases donde el estudiante participa y las tareas publicadas de sus cursos.
  const [sessions, tasks, nextSessions, nextTasks, subs] = await Promise.all([
    supabase.from("class_sessions").select(SESSION_COLUMNS).gte("starts_at", from).lt("starts_at", to).order("starts_at").limit(300).returns<Session[]>(),
    supabase
      .from("assignments")
      .select("id,title,due_at,course:courses!fk_assignments_course_id(title)")
      .eq("status", "published")
      .gte("due_at", from)
      .lt("due_at", to)
      .limit(200)
      .returns<Task[]>(),
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .eq("status", "scheduled")
      .gte("ends_at", new Date(now).toISOString())
      .order("starts_at")
      .limit(5)
      .returns<Session[]>(),
    supabase
      .from("assignments")
      .select("id,title,due_at,course:courses!fk_assignments_course_id(title)")
      .eq("status", "published")
      .gte("due_at", new Date(now).toISOString())
      .order("due_at")
      .limit(10)
      .returns<Task[]>(),
    supabase.from("assignment_submissions").select("assignment_id").eq("student_id", userId).limit(1000).returns<{ assignment_id: string }[]>(),
  ]);
  const sent = new Set((subs.data ?? []).map((s) => s.assignment_id));

  const sessionToEvent = (s: Session) =>
    sessionEvent(s, now, {
      detail: [s.course?.title ?? (s.student_id ? "Clase individual" : null), s.teacher?.name && `con ${s.teacher.name}`].filter(Boolean).join(" · ") || undefined,
      // Solo se enlaza cuando la clase está por empezar o en curso: el botón abre la videollamada.
      href: s.status === "scheduled" && s.meeting_url && new Date(s.starts_at).getTime() - now < 15 * 60_000 && new Date(s.ends_at).getTime() > now ? s.meeting_url : undefined,
    });
  const taskToEvent = (t: Task): CalendarEvent => ({
    id: `t-${t.id}`,
    title: `Entrega: ${t.title}`,
    start: t.due_at,
    kind: "task",
    state: sent.has(t.id) ? "done" : new Date(t.due_at).getTime() < now ? "overdue" : undefined,
    detail: sent.has(t.id) ? "Ya la entregaste" : t.course?.title,
    href: `/panel/tareas/${t.id}`,
  });

  const events = [...(sessions.data ?? []).map(sessionToEvent), ...(tasks.data ?? []).map(taskToEvent)];
  const upcoming = [...(nextSessions.data ?? []).map(sessionToEvent), ...(nextTasks.data ?? []).filter((t) => !sent.has(t.id)).map(taskToEvent)]
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 6);

  return (
    <div className="grid gap-14 xl:grid-cols-[1fr_320px]">
      <Schedule range={range} events={events} basePath="/panel/calendario" nowMs={now} />
      <div className="xl:pt-[4.5rem]">
        <Upcoming events={upcoming} empty="No tienes clases ni entregas próximas. Cuando tu maestro programe algo, aparecerá aquí." />
      </div>
    </div>
  );
}

export default function StudentCalendarPage({ searchParams }: PageProps<"/panel/calendario">) {
  return (
    <>
      <h1 className="mb-8 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mi calendario</h1>
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-3xl bg-surface" />}>
        <Calendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}

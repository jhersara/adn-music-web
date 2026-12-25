import { joinHref } from "@/lib/classroom-link";
import type { Metadata } from "next";
import { Suspense } from "react";
import {
  StudentAgenda,
  type AttendanceMark,
} from "@/components/calendar/student-agenda";
import { addDays, dayKey, dayStartIso, minutesOfDay } from "@/lib/calendar";
import {
  addMonths,
  monthCells,
  toneAt,
  type AgendaAttendance,
  type AgendaCourse,
  type AgendaEvent,
} from "@/lib/agenda";
import { requireUser } from "@/lib/panel";

export const metadata: Metadata = {
  title: "Mi calendario",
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
  course: { title: string } | null;
  teacher: { name: string } | null;
};
type Task = {
  id: string;
  title: string;
  due_at: string;
  course_id: string;
  max_score: number | null;
  course: { title: string } | null;
};
type Submission = { assignment_id: string; score: number | null };
type Mark = {
  session_id: string;
  status: AgendaAttendance;
  session: { title: string; starts_at: string } | null;
};
type Overview = { status: string; course: { id: string; title: string } };

const nowMs = () => Date.now();
const BASE_HREF = "/panel/calendario";
const SESSION_COLUMNS =
  "id,course_id,title,description,starts_at,ends_at,status,student_id,meeting_url,location,course:courses!fk_class_sessions_course_id(title),teacher:profiles!fk_class_sessions_teacher_id(name)";
const TASK_COLUMNS =
  "id,title,due_at,course_id,max_score,course:courses!fk_assignments_course_id(title)";
const STATUS = {
  scheduled: "programada",
  completed: "dada",
  cancelled: "cancelada",
} as const;
const validDay = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const score = (n: number) =>
  n.toLocaleString("es-CO", { maximumFractionDigits: 1 });

async function Calendar({
  searchParams,
}: {
  searchParams: PageProps<"/panel/calendario">["searchParams"];
}) {
  const sp = await searchParams;
  const { supabase, userId } = await requireUser("/panel/calendario");
  const now = nowMs();
  const nowIso = new Date(now).toISOString();
  const focus = validDay(sp.fecha) ? sp.fecha : dayKey(now);
  // Tres meses (el anterior, el elegido y el siguiente) para moverse sin esperar.
  const loaded = {
    from: monthCells(addMonths(focus, -1))[0],
    to: addDays(monthCells(addMonths(focus, 1))[41], 1),
  };
  const from = dayStartIso(loaded.from);
  const to = dayStartIso(loaded.to);

  // La base solo devuelve las clases donde el estudiante participa, las tareas publicadas de sus cursos y su propia asistencia.
  const [overview, sessions, tasks, pending, next, marks] = await Promise.all([
    supabase.rpc("get_my_enrollment_overview"),
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .gte("starts_at", from)
      .lt("starts_at", to)
      .order("starts_at")
      .limit(500)
      .returns<Session[]>(),
    supabase
      .from("assignments")
      .select(TASK_COLUMNS)
      .eq("status", "published")
      .gte("due_at", from)
      .lt("due_at", to)
      .limit(300)
      .returns<Task[]>(),
    supabase
      .from("assignments")
      .select(TASK_COLUMNS)
      .eq("status", "published")
      .gte("due_at", new Date(now - 14 * 86_400_000).toISOString())
      .order("due_at")
      .limit(30)
      .returns<Task[]>(),
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .eq("status", "scheduled")
      .gte("ends_at", nowIso)
      .order("starts_at")
      .limit(1)
      .returns<Session[]>(),
    supabase
      .from("attendances")
      .select(
        "session_id,status,session:class_sessions!fk_attendances_session_id(title,starts_at)",
      )
      .eq("student_id", userId)
      .limit(500)
      .returns<Mark[]>(),
  ]);

  const taskIds = [
    ...new Set(
      [...(tasks.data ?? []), ...(pending.data ?? [])].map((t) => t.id),
    ),
  ];
  const { data: subs } = taskIds.length
    ? await supabase
        .from("assignment_submissions")
        .select("assignment_id,score")
        .eq("student_id", userId)
        .in("assignment_id", taskIds)
        .returns<Submission[]>()
    : { data: [] as Submission[] };
  const sent = new Map((subs ?? []).map((s) => [s.assignment_id, s]));
  const attendanceOf = new Map(
    (marks.data ?? []).map((m) => [m.session_id, m.status]),
  );

  // Cursos: primero los inscritos (en su orden), luego cualquier otro que aparezca en clases o tareas.
  const titles = new Map<string, string>();
  for (const e of (overview.data ?? []) as Overview[])
    if (e.status === "active" || e.status === "completed")
      titles.set(e.course.id, e.course.title);
  for (const r of [
    ...(sessions.data ?? []),
    ...(tasks.data ?? []),
    ...(pending.data ?? []),
    ...(next.data ?? []),
  ])
    if (r.course_id && r.course && !titles.has(r.course_id))
      titles.set(r.course_id, r.course.title);
  const courses: AgendaCourse[] = [...titles].map(([id, title], i) => ({
    id,
    title,
    tone: toneAt(i),
    students: [],
  }));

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
    link: s.status === "scheduled" ? joinHref(s.id, s.meeting_url) : null,
    location: s.location,
    note: s.description,
    href: BASE_HREF,
    teacher: s.teacher?.name ?? null,
    attendance: attendanceOf.get(s.id) ?? null,
  });
  const toTask = (t: Task): AgendaEvent => {
    const sub = sent.get(t.id);
    return {
      id: `t-${t.id}`,
      ref: t.id,
      day: dayKey(t.due_at),
      start: minutesOfDay(t.due_at),
      mins: 0,
      courseId: t.course_id,
      kind: "entrega",
      title: t.title,
      status: "programada",
      href: `/panel/tareas?tarea=${t.id}`,
      sent: Boolean(sub),
      grade:
        sub?.score != null
          ? `${score(sub.score)} / ${score(t.max_score ?? 5)}`
          : null,
    };
  };

  const events = [
    ...(sessions.data ?? []).map(toEvent),
    ...(tasks.data ?? []).map(toTask),
  ];
  const attendance: AttendanceMark[] = (marks.data ?? [])
    .filter((m) => m.session)
    .sort((a, b) => a.session!.starts_at.localeCompare(b.session!.starts_at))
    .map((m) => ({
      id: m.session_id,
      day: dayKey(m.session!.starts_at),
      title: m.session!.title,
      status: m.status,
    }));
  const nextRow = next.data?.[0];

  return (
    <StudentAgenda
      key={focus}
      courses={courses}
      events={events}
      next={nextRow ? toEvent(nextRow) : null}
      pending={(pending.data ?? []).map(toTask)}
      attendance={attendance}
      focus={focus}
      loaded={loaded}
      nowMs={now}
    />
  );
}

export default function StudentCalendarPage({
  searchParams,
}: PageProps<"/panel/calendario">) {
  return (
    <>
      <h1 className="sr-only">Mi calendario</h1>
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

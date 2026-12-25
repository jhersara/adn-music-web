import type { Metadata } from "next";
import { Suspense } from "react";
import { courseImage } from "@/components/catalog/course-card";
import {
  StudentHomeView,
  type HomeCourse,
  type HomeTask,
} from "@/components/student/home-view";
import type { WeekItem } from "@/components/student/week-staff";
import { FlashToast } from "@/components/toast";
import { hourLabel } from "@/lib/agenda";
import {
  addDays,
  dayKey,
  dayStartIso,
  dayTitle,
  minutesOfDay,
} from "@/lib/calendar";
import { joinHref } from "@/lib/classroom-link";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import {
  getInstruments,
  instrumentOf,
  instrumentPhoto,
} from "@/lib/instruments";
import { requireUser } from "@/lib/panel";
import { taskPassed, type CourseWaiting } from "@/lib/student";

export const metadata: Metadata = {
  title: "Mi panel",
  robots: { index: false },
};

type Overview = {
  id: string;
  status: string;
  progressPercent: number;
  course: { id: string; title: string; imageUrl: string | null };
  certificate: { id: string; status: string } | null;
  progressSummary: {
    totalLessons: number;
    completedLessons: number;
    nextLesson: { id: string; title: string } | null;
    waiting?: CourseWaiting;
    closedModules?: string[];
  };
};
type Session = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  meeting_url: string | null;
  status: string;
  course: { title: string } | null;
  teacher: { name: string } | null;
};
type Task = {
  id: string;
  title: string;
  due_at: string | null;
  max_score: number | null;
  module_id: string | null;
  course: { title: string } | null;
};
type Submission = {
  assignment_id: string;
  status: string;
  score: number | null;
  reviewed_at: string | null;
};

const nowMs = () => Date.now();
const ms = (iso: string) => new Date(iso).getTime();
const score = (n: number) =>
  n.toLocaleString("es-CO", { maximumFractionDigits: 1 });
const fallbackPhoto = SECTION_DEFAULTS.learn.cards[0].photo;
const ORDER = ["active", "paused", "completed"];
const TASKS_SHOWN = 5;

/** "Vence mañana", "Vence el miércoles", "Venció el 3 de dic"… */
function dueLabel(due: string | null, now: number) {
  if (!due) return "Sin fecha límite";
  const day = dayKey(due);
  const today = dayKey(now);
  const date = dayTitle(day, { day: "numeric", month: "short" });
  if (ms(due) < now) return day === today ? "Venció hoy" : `Venció el ${date}`;
  if (day === today) return `Vence hoy, ${hourLabel(minutesOfDay(due))}`;
  if (day === addDays(today, 1)) return "Vence mañana";
  if (day < addDays(today, 7))
    return `Vence el ${dayTitle(day, { weekday: "long" })}`;
  return `Vence el ${date}`;
}

async function PanelContent({
  searchParams,
}: {
  searchParams: PageProps<"/panel">["searchParams"];
}) {
  const sp = await searchParams;
  const { supabase, userId, profile } = await requireUser("/panel");
  const now = nowMs();
  const today = dayKey(now);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  // La base solo devuelve las clases donde el estudiante participa y las tareas publicadas de sus cursos.
  const [overview, sessions, assignments, instruments] = await Promise.all([
    supabase.rpc("get_my_enrollment_overview"),
    supabase
      .from("class_sessions")
      .select(
        "id,title,starts_at,ends_at,meeting_url,status,course:courses!fk_class_sessions_course_id(title),teacher:profiles!fk_class_sessions_teacher_id(name)",
      )
      .gte("ends_at", dayStartIso(today))
      .neq("status", "cancelled")
      .order("starts_at")
      .limit(60)
      .returns<Session[]>(),
    supabase
      .from("assignments")
      .select(
        "id,title,due_at,max_score,module_id,course:courses!fk_assignments_course_id(title)",
      )
      .eq("status", "published")
      .order("due_at", { ascending: false, nullsFirst: true })
      .limit(200)
      .returns<Task[]>(),
    getInstruments(),
  ]);

  const enrolled = ((overview.data ?? []) as Overview[])
    .filter((e) => ORDER.includes(e.status))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  // Las tareas de un módulo cerrado aparecen cuando el módulo se abre.
  const closed = new Set(
    enrolled.flatMap((e) => e.progressSummary?.closedModules ?? []),
  );
  const tasks = (assignments.data ?? []).filter(
    (t) => !t.module_id || !closed.has(t.module_id),
  );

  const [info, submissions] = await Promise.all([
    enrolled.length
      ? supabase
          .from("courses")
          .select("id,category,instrument")
          .in(
            "id",
            enrolled.map((e) => e.course.id),
          )
          .returns<
            { id: string; category: string; instrument: string | null }[]
          >()
      : null,
    tasks.length
      ? supabase
          .from("assignment_submissions")
          .select("assignment_id,status,score,reviewed_at")
          .eq("student_id", userId)
          .in(
            "assignment_id",
            tasks.map((t) => t.id),
          )
          .returns<Submission[]>()
      : null,
  ]);

  for (const [what, r] of Object.entries({
    cursos: overview,
    clases: sessions,
    tareas: assignments,
    entregas: submissions,
  }))
    if (r?.error)
      console.error(`[panel] no se pudieron leer ${what}`, r.error.message);
  const failed = Boolean(
    overview.error ||
      sessions.error ||
      assignments.error ||
      submissions?.error,
  );
  // Sin la lista de cursos no se puede decir «todavía no tienes cursos»: sería falso.
  if (overview.error)
    return (
      <div role="alert" className="rounded-3xl border border-line-strong p-8">
        <h1 className="display text-[1.8rem]">No pudimos cargar tu resumen</h1>
        <p className="mt-3 text-muted">
          Tus cursos y tu avance están guardados. Recarga la página en un
          momento.
        </p>
      </div>
    );

  const courses: HomeCourse[] = enrolled.map((e) => {
    const row = info?.data?.find((c) => c.id === e.course.id);
    return {
      id: e.course.id,
      title: e.course.title,
      status: e.status as HomeCourse["status"],
      photo:
        courseImage(e.course.imageUrl) ??
        (row ? instrumentPhoto(instrumentOf(row, instruments)) : null) ??
        fallbackPhoto,
      done: e.progressSummary?.completedLessons ?? 0,
      total: e.progressSummary?.totalLessons ?? 0,
      pct: Math.max(0, Math.min(100, Math.round(e.progressPercent ?? 0))),
      next: e.progressSummary?.nextLesson ?? null,
      certificateId:
        e.certificate?.status === "issued" ? e.certificate.id : null,
      waiting: e.progressSummary?.waiting ?? null,
    };
  });

  const sent = new Map(
    (submissions?.data ?? []).map((s) => [s.assignment_id, s]),
  );
  // Si no se pudo saber qué entregó, no se le reclama nada.
  const again = (t: Task) =>
    sent.get(t.id)?.status === "reviewed" &&
    !taskPassed(sent.get(t.id), t.max_score);
  const pending = submissions?.error
    ? []
    : tasks.filter((t) => !sent.has(t.id) || again(t));

  const list = sessions.data ?? [];
  const week: WeekItem[] = [
    ...list.map((s): WeekItem => {
      const day = dayKey(s.starts_at);
      return {
        id: `s-${s.id}`,
        kind: "clase",
        // Una clase que empezó anoche y sigue en curso se muestra hoy.
        day: day < today ? today : day,
        min: minutesOfDay(s.starts_at),
        startsAt: ms(s.starts_at),
        endsAt: ms(s.ends_at),
        title: s.title,
        detail: `${s.course?.title ?? "clase personalizada"}${s.teacher?.name ? ` con ${s.teacher.name}` : ""}`,
        href: joinHref(s.id, s.meeting_url),
        done: s.status === "completed",
      };
    }),
    ...pending
      .filter((t) => t.due_at)
      .map(
        (t): WeekItem => ({
          id: `t-${t.id}`,
          kind: "tarea",
          day: dayKey(t.due_at!),
          min: minutesOfDay(t.due_at!),
          startsAt: ms(t.due_at!),
          endsAt: ms(t.due_at!),
          title: t.title,
          detail: t.course?.title ?? "tu curso",
          href: `/panel/tareas?tarea=${t.id}`,
        }),
      ),
  ]
    .filter((i) => days.includes(i.day))
    .sort((a, b) => a.startsAt - b.startsAt);

  const after = list.find((s) => dayKey(s.starts_at) > days[6]);
  const later = after
    ? `${after.title}, ${dayTitle(dayKey(after.starts_at), { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}, ${hourLabel(minutesOfDay(after.starts_at)).replaceAll(" ", "\u00a0")}`
    : null;

  // Primero lo que está por vencer, luego lo que no tiene fecha y al final lo vencido (lo más reciente antes).
  const rank = (t: Task) =>
    again(t) ? 0 : !t.due_at ? 1 : ms(t.due_at) < now ? 2 : 0;
  const queue = [...pending].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.due_at && b.due_at
        ? (ms(a.due_at) - ms(b.due_at)) * (rank(a) === 2 ? -1 : 1)
        : 0),
  );
  const homeTasks: HomeTask[] = queue.slice(0, TASKS_SHOWN).map((t) => ({
    id: t.id,
    title: t.title,
    course: t.course?.title ?? "Curso",
    when: again(t) ? "Vuelve a entregarla" : dueLabel(t.due_at, now),
    late: rank(t) === 2,
  }));

  const lastGraded = (submissions?.data ?? [])
    .filter((s) => s.status === "reviewed" && s.score != null)
    .sort((a, b) => (b.reviewed_at ?? "").localeCompare(a.reviewed_at ?? ""))[0];
  const gradedTask = tasks.find((t) => t.id === lastGraded?.assignment_id);

  return (
    <>
      {sp.inscrito === "1" && (
        <FlashToast message="¡Listo! Ya estás inscrito. Tu curso aparece abajo." />
      )}
      {failed && (
        <p
          role="alert"
          className="mb-8 rounded-2xl border border-danger/50 px-5 py-4 text-sm"
        >
          No pudimos cargar una parte de tu resumen. Recarga la página en un
          momento.
        </p>
      )}
      <StudentHomeView
        key={today}
        name={profile.name?.trim().split(/\s+/)[0] ?? ""}
        nowMs={now}
        days={days}
        week={week}
        later={later}
        courses={courses}
        tasks={homeTasks}
        tasksTotal={pending.length}
        graded={
          lastGraded && gradedTask
            ? {
                id: gradedTask.id,
                title: gradedTask.title,
                grade: `${score(lastGraded.score!)}\u00a0/\u00a0${score(gradedTask.max_score ?? 5)}`,
              }
            : null
        }
      />
    </>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-12 w-64 rounded-2xl bg-surface md:h-16" />
      <div className="mt-8 h-[30rem] rounded-[32px] bg-surface" />
      <div className="mt-14 grid gap-4 md:grid-cols-2">
        <div className="aspect-[4/3] rounded-3xl bg-surface md:aspect-[16/11]" />
        <div className="hidden aspect-[16/11] rounded-3xl bg-surface md:block" />
      </div>
    </div>
  );
}

export default function PanelPage({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <PanelContent searchParams={searchParams} />
    </Suspense>
  );
}

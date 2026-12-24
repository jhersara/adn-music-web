import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { courseImage } from "@/components/catalog/course-card";
import { MyCoursesView, type MyCourse } from "@/components/student/my-courses";
import { hourLabel } from "@/lib/agenda";
import { addDays, dayKey, dayTitle, minutesOfDay } from "@/lib/calendar";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import {
  getInstruments,
  instrumentOf,
  instrumentPhoto,
} from "@/lib/instruments";
import { courseTracks } from "@/lib/my-courses";
import { requireUser } from "@/lib/panel";
import { WAITING_TEXT, type CourseWaiting, type Curriculum } from "@/lib/student";
import { getPublicTeachers } from "@/lib/teachers-public";

export const metadata: Metadata = {
  title: "Mis cursos",
  robots: { index: false },
};

type Overview = {
  id: string;
  status: string;
  progressPercent: number;
  course: {
    id: string;
    title: string;
    imageUrl: string | null;
    teacherId: string | null;
    status: string;
  };
  certificate: { id: string; status: string } | null;
  progressSummary: {
    totalLessons: number;
    completedLessons: number;
    waiting?: CourseWaiting;
  };
};
type Session = { course_id: string; starts_at: string };

const ORDER = ["active", "paused", "completed"];
const nowMs = () => Date.now();

/** "hoy, 6 p. m.", "mañana, 9 a. m.", "sábado, 10 a. m."… */
function classLabel(startsAt: string, now: number) {
  if (new Date(startsAt).getTime() <= now) return "ahora mismo";
  const day = dayKey(startsAt);
  const today = dayKey(now);
  const when =
    day === today
      ? "hoy"
      : day === addDays(today, 1)
        ? "mañana"
        : day < addDays(today, 7)
          ? dayTitle(day, { weekday: "long" })
          : dayTitle(day, { day: "numeric", month: "long" });
  return `${when}, ${hourLabel(minutesOfDay(startsAt)).replaceAll(" ", "\u00a0")}`;
}

async function Courses() {
  const { supabase } = await requireUser("/panel/cursos");
  const now = nowMs();
  const { data, error } = await supabase.rpc("get_my_enrollment_overview");
  // Sin la lista no se puede decir «todavía no tienes cursos»: sería falso.
  if (error) {
    console.error("[mis cursos] no se pudo leer la lista", error.message);
    return (
      <div
        role="alert"
        className="mt-8 rounded-3xl border border-line-strong p-8"
      >
        <h2 className="display text-[1.8rem]">No pudimos cargar tus cursos</h2>
        <p className="mt-3 text-muted">
          Tus cursos y tu avance están guardados. Recarga la página en un
          momento.
        </p>
      </div>
    );
  }

  const list = ((data ?? []) as Overview[])
    .filter((e) => ORDER.includes(e.status))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));

  if (!list.length)
    return (
      <div className="mt-8 flex flex-col items-start gap-6 rounded-[32px] border border-line bg-ink-soft p-7 md:p-11">
        <h2 className="display text-[clamp(1.8rem,4vw,2.6rem)]">
          Elige tu primer curso
        </h2>
        <p className="max-w-md text-lg text-muted">
          Todavía no tienes cursos. Cuando te inscribas, aquí estarán todas sus
          lecciones.
        </p>
        <Link href="/cursos" className="btn btn-primary">
          Explorar cursos <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
    );

  const ids = list.map((e) => e.course.id);
  // La base solo abre las lecciones de cursos publicados y con el acceso al día.
  const canOpen = (e: Overview) =>
    e.status !== "paused" && e.course.status === "active";
  const [info, sessions, instruments, teachers, curricula] = await Promise.all([
    supabase
      .from("courses")
      .select("id,category,instrument")
      .in("id", ids)
      .returns<{ id: string; category: string; instrument: string | null }[]>(),
    supabase
      .from("class_sessions")
      .select("course_id,starts_at")
      .in("course_id", ids)
      .gte("ends_at", new Date(now).toISOString())
      .not("status", "in", "(cancelled,completed)")
      .order("starts_at")
      .limit(100)
      .returns<Session[]>(),
    getInstruments(),
    getPublicTeachers().catch(() => []),
    Promise.all(
      list.map((e) =>
        canOpen(e)
          ? supabase.rpc("get_course_curriculum", { p_course_id: e.course.id })
          : null,
      ),
    ),
  ]);
  for (const [what, r] of [
    ["los datos del curso", info],
    ["las clases", sessions],
    ...curricula.map((r) => ["las lecciones", r] as const),
  ] as const)
    if (r?.error)
      console.error(`[mis cursos] no se pudieron leer ${what}`, r.error.message);

  const courses = list.map((e, i): MyCourse => {
    const row = info.data?.find((c) => c.id === e.course.id);
    const s = e.progressSummary;
    const total = s?.totalLessons ?? 0;
    const status = e.status as MyCourse["status"];
    const cur = curricula[i]?.data as Curriculum | null | undefined;
    const { modules, next } = cur
      ? courseTracks(cur, status === "completed")
      : { modules: [], next: null };
    const session =
      status === "active"
        ? sessions.data?.find((x) => x.course_id === e.course.id)
        : undefined;
    const waiting = status === "active" ? s?.waiting : null;
    return {
      id: e.course.id,
      title: e.course.title,
      photo:
        courseImage(e.course.imageUrl) ??
        (row ? instrumentPhoto(instrumentOf(row, instruments)) : null) ??
        SECTION_DEFAULTS.learn.cards[0].photo,
      teacher: teachers.find((t) => t.id === e.course.teacherId)?.name ?? null,
      status,
      done: s?.completedLessons ?? 0,
      total,
      pct:
        status === "completed"
          ? 100
          : Math.max(0, Math.min(100, Math.round(e.progressPercent ?? 0))),
      nextClass: session ? classLabel(session.starts_at, now) : null,
      certificateId:
        e.certificate?.status === "issued" ? e.certificate.id : null,
      // Si ya hay algo que hacer, el botón lo dice: no hace falta el aviso.
      waiting: waiting && !next ? `${WAITING_TEXT[waiting]}.` : null,
      next,
      modules,
      note:
        status === "paused"
          ? "Tu acceso está en pausa. Tu avance sigue guardado: al reactivarlo continúas donde ibas."
          : e.course.status !== "active"
            ? "Este curso ya no está publicado, así que sus lecciones no se pueden abrir."
            : !cur
              ? "No pudimos cargar las lecciones. Recarga la página en un momento."
              : !modules.length
                ? "Tu maestro está preparando las lecciones."
                : null,
      classroom: Boolean(cur) && modules.length > 0,
    };
  });

  return <MyCoursesView courses={courses} />;
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="mt-10 animate-pulse">
      <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="aspect-[1.42] w-full max-w-xl rounded-xl bg-surface" />
        <div className="h-[28rem] rounded-xl bg-surface" />
      </div>
    </div>
  );
}

export default function MyCoursesPage() {
  return (
    <>
      <h1 className="display text-[clamp(2.3rem,6vw,4rem)]">Mis cursos</h1>
      <Suspense fallback={<Skeleton />}>
        <Courses />
      </Suspense>
    </>
  );
}

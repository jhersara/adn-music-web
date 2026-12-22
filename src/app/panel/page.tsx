import { joinHref } from "@/lib/classroom-link";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowUpRight,
  Award,
  CalendarClock,
  PlayCircle,
  Video,
} from "lucide-react";
import { dateTime, requireUser } from "@/lib/panel";
import { FlashToast } from "@/components/toast";

export const metadata: Metadata = {
  title: "Mi panel",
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
    mode: string | null;
  };
  certificate: { id: string; status: string } | null;
  progressSummary: {
    totalLessons: number;
    completedLessons: number;
    nextLesson: { id: string; title: string } | null;
  };
};
type Session = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  meeting_url: string | null;
  status: string;
  course: { title: string } | null;
  teacher: { name: string } | null;
};

/** Momento actual en milisegundos (componente de servidor: se calcula una vez por petición). */
const nowMs = () => Date.now();

const STATUS: Record<string, string> = {
  active: "En curso",
  completed: "Terminado",
  paused: "En pausa",
  cancelled: "Cancelado",
};

async function PanelContent({
  searchParams,
}: {
  searchParams: PageProps<"/panel">["searchParams"];
}) {
  const sp = await searchParams;
  const { supabase, profile } = await requireUser("/panel");
  const now = nowMs();
  const since = new Date(now - 60 * 60 * 1000).toISOString();

  const [overview, sessions] = await Promise.all([
    supabase.rpc("get_my_enrollment_overview"),
    supabase
      .from("class_sessions")
      .select(
        "id,title,starts_at,ends_at,meeting_url,status,course:courses!fk_class_sessions_course_id(title),teacher:profiles!fk_class_sessions_teacher_id(name)",
      )
      .gte("starts_at", since)
      .neq("status", "cancelled")
      .order("starts_at")
      .limit(6)
      .returns<Session[]>(),
  ]);
  const courses = ((overview.data ?? []) as Overview[]).filter(
    (e) => e.status !== "cancelled",
  );
  const upcoming = sessions.data ?? [];
  const firstName = profile.name?.split(" ")[0] ?? "";

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">
        Hola{firstName ? `, ${firstName}` : ""}.
      </h1>
      {sp.inscrito === "1" && (
        <FlashToast message="¡Listo! Ya estás inscrito. Tu curso aparece abajo." />
      )}

      <div className="mt-14 grid gap-14 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="t-cursos">
          <h2
            id="t-cursos"
            className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
          >
            Mis cursos
          </h2>
          {courses.length ? (
            <ul className="mt-4 grid gap-4">
              {courses.map((e) => {
                const pct = Math.max(
                  0,
                  Math.min(100, Math.round(e.progressPercent ?? 0)),
                );
                const next = e.progressSummary?.nextLesson;
                return (
                  <li
                    key={e.id}
                    className="rounded-2xl border border-line bg-ink-soft p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={e.status === "paused" ? "/panel/suscripcion" : `/panel/cursos/${e.course.id}`}
                          className="display text-[1.5rem] leading-tight hover:text-brand"
                        >
                          {e.course.title}
                        </Link>
                        <p className="mt-1 text-sm text-muted">
                          {STATUS[e.status] ?? e.status}
                          {e.progressSummary?.totalLessons
                            ? ` · ${e.progressSummary.completedLessons} de ${e.progressSummary.totalLessons} lecciones`
                            : ""}
                        </p>
                      </div>
                      {e.certificate?.status === "issued" && (
                        <Link
                          href={`/panel/certificados/${e.certificate.id}`}
                          className="btn btn-ghost btn-sm"
                        >
                          <Award size={16} aria-hidden="true" /> Certificado
                        </Link>
                      )}
                    </div>
                    <div className="mt-4 flex items-center gap-3">
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Progreso en ${e.course.title}`}
                      >
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-11 text-right text-sm font-bold tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    {e.status === "paused" && (
                      <Link href="/panel/suscripcion" className="btn btn-primary btn-sm mt-4">
                        Reactivar mi acceso
                      </Link>
                    )}
                    {next && e.status === "active" && (
                      <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                        <PlayCircle size={15} aria-hidden="true" /> Sigue con:{" "}
                        <Link
                          href={`/panel/cursos/${e.course.id}?leccion=${next.id}`}
                          className="text-paper underline-offset-4 hover:underline"
                        >
                          {next.title}
                        </Link>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-4 flex flex-col items-start gap-5 rounded-3xl border border-dashed border-line-strong p-8">
              <p className="max-w-md text-lg">
                Todavía no tienes cursos. Explora el catálogo y elige por dónde
                empezar.
              </p>
              <Link href="/cursos" className="btn btn-primary">
                Explorar cursos <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        <section aria-labelledby="t-clases">
          <h2
            id="t-clases"
            className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
          >
            Próximas clases en vivo
          </h2>
          {upcoming.length ? (
            <ul className="mt-4 grid gap-3">
              {upcoming.map((s) => {
                const live =
                  new Date(s.starts_at).getTime() <= now + 10 * 60 * 1000;
                return (
                  <li key={s.id} className="rounded-2xl border border-line p-4">
                    <p className="font-bold">{s.title}</p>
                    <p className="mt-1 text-sm text-muted">
                      {s.course?.title ?? "Clase personalizada"}
                      {s.teacher?.name ? ` · con ${s.teacher.name}` : ""}
                    </p>
                    <p className="mt-2 flex items-center gap-2 text-sm first-letter:uppercase">
                      <CalendarClock
                        size={15}
                        aria-hidden="true"
                        className="text-brand"
                      />{" "}
                      {dateTime(s.starts_at)}
                    </p>
                    {live && (
                      <a
                        href={joinHref(s.id, s.meeting_url)}
                        {...(s.meeting_url
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                        className="btn btn-primary btn-sm mt-3"
                      >
                        <Video size={16} aria-hidden="true" />{" "}
                        {s.meeting_url ? "Entrar a la clase" : "Entrar al aula"}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
              No tienes clases programadas. Cuando tu maestro agende una,
              aparecerá aquí y te avisaremos antes de empezar.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

export default function PanelPage({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense
      fallback={<div className="h-40 animate-pulse rounded-3xl bg-surface" />}
    >
      <PanelContent searchParams={searchParams} />
    </Suspense>
  );
}

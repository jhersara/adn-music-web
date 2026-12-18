import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Link2,
  Radio,
  SquarePlay,
  Dumbbell,
} from "lucide-react";
import { LessonDone } from "@/components/panel/lesson-done";
import { QuizTaker } from "@/components/panel/quiz-taker";
import { requireUser, dateTime } from "@/lib/panel";
import {
  isHttps,
  LESSON_LABEL,
  sortCurriculum,
  videoEmbed,
  type Curriculum,
  type CurriculumLesson,
  type CurriculumModule,
  type StudentQuiz,
} from "@/lib/student";

export const metadata: Metadata = { title: "Aula", robots: { index: false } };

const ICON = {
  video: SquarePlay,
  audio: Headphones,
  pdf: FileText,
  text: FileText,
  live: Radio,
  exercise: Dumbbell,
} as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Assignment = { id: string; title: string; due_at: string | null };
type Submission = { assignment_id: string; status: string };

/** Texto de la lección en párrafos (sin HTML: lo que escribe el maestro se muestra tal cual). */
function Prose({ text }: { text: string }) {
  return (
    <div className="grid max-w-[68ch] gap-4 text-[1.0625rem] leading-relaxed">
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}

function LessonBody({ lesson }: { lesson: CurriculumLesson }) {
  const content = lesson.content?.trim() ?? "";
  if (!content)
    return (
      <p className="rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
        Tu maestro todavía no ha subido el material de esta lección.
      </p>
    );

  if (lesson.content_type === "video") {
    const embed = videoEmbed(content);
    if (embed)
      return (
        <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-surface">
          <iframe
            src={embed}
            title={lesson.title}
            className="size-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            loading="lazy"
          />
        </div>
      );
    if (isHttps(content))
      return (
        <video
          src={content}
          controls
          preload="metadata"
          playsInline
          className="aspect-video w-full rounded-2xl border border-line bg-surface"
        >
          Tu navegador no puede reproducir este video.{" "}
          <a href={content}>Ábrelo aquí</a>.
        </video>
      );
  }
  if (lesson.content_type === "audio" && isHttps(content))
    return (
      <div className="rounded-2xl border border-line bg-ink-soft p-5">
        <audio src={content} controls preload="metadata" className="w-full">
          Tu navegador no puede reproducir este audio.{" "}
          <a href={content}>Ábrelo aquí</a>.
        </audio>
      </div>
    );
  if (lesson.content_type === "pdf" && isHttps(content))
    return (
      <div className="grid gap-3">
        <iframe
          src={content}
          title={lesson.title}
          className="hidden h-[70dvh] w-full rounded-2xl border border-line bg-surface md:block"
          loading="lazy"
        />
        <a
          href={content}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost btn-sm justify-self-start"
        >
          <Download size={16} aria-hidden="true" /> Abrir el PDF
        </a>
      </div>
    );
  // Texto, ejercicio o clase en vivo: se muestra el contenido; si es solo un enlace, un botón para abrirlo.
  if (isHttps(content) && !/\s/.test(content))
    return (
      <a
        href={content}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-primary justify-self-start"
      >
        <ExternalLink size={18} aria-hidden="true" />{" "}
        {lesson.content_type === "live"
          ? "Entrar a la clase"
          : "Abrir el material"}
      </a>
    );
  return <Prose text={content} />;
}

/** Mejor intento del estudiante (o null si no lo ha presentado). */
const bestOf = (q: StudentQuiz) =>
  (q.attempts ?? []).reduce<StudentQuiz["attempts"][number] | null>(
    (b, a) => (!b || a.score > b.score ? a : b),
    null,
  );

function QuizView({
  module,
  index,
}: {
  module: CurriculumModule & { quiz: StudentQuiz };
  index: number;
}) {
  const q = module.quiz;
  const attempts = q.attempts ?? [];
  const left = q.max_attempts
    ? Math.max(0, q.max_attempts - attempts.length)
    : null;
  const best = bestOf(q);
  const n = q.questions.length;
  return (
    <>
      <p className="flex items-center gap-2 text-xs font-bold tracking-[0.12em] text-brand uppercase">
        <ClipboardCheck size={15} aria-hidden="true" /> Cuestionario · Módulo{" "}
        {index + 1}
      </p>
      <h2 className="mt-3 text-[clamp(1.5rem,3.5vw,2.25rem)] leading-tight font-black tracking-[-0.03em]">
        {q.title}
      </h2>
      {q.instructions && (
        <p className="mt-3 max-w-[68ch] whitespace-pre-line text-muted">
          {q.instructions}
        </p>
      )}
      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
        <li>
          {n} {n === 1 ? "pregunta" : "preguntas"}
        </li>
        <li>Apruebas con {q.passing_score} %</li>
        <li>
          {q.max_attempts
            ? `${attempts.length} de ${q.max_attempts} intentos usados`
            : "Intentos sin límite"}
        </li>
      </ul>
      {best && (
        <p
          className={`mt-4 inline-flex items-center gap-2 text-sm font-bold ${best.passed ? "text-success" : ""}`}
        >
          {best.passed && <CheckCircle2 size={17} aria-hidden="true" />} Tu
          mejor nota: {best.score} %{best.passed ? " · Aprobado" : ""}
        </p>
      )}
      <div className="mt-8">
        <QuizTaker
          key={q.id}
          moduleId={module.id}
          questions={q.questions.map(({ id, prompt, options }) => ({
            id,
            prompt,
            options: options.map((o) => ({ id: o.id, text: o.text })),
          }))}
          passingScore={q.passing_score}
          attemptsLeft={left}
        />
      </div>
      {attempts.length > 0 && (
        <section aria-labelledby="t-intentos" className="mt-10">
          <h3
            id="t-intentos"
            className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
          >
            Tus intentos
          </h3>
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
            {attempts.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-4 px-4 py-3 text-sm"
              >
                <span className="min-w-0 flex-1 text-muted first-letter:uppercase">
                  {dateTime(a.submitted_at)}
                </span>
                <span className="tabular-nums">
                  {a.correct_count}/{a.total_questions}
                </span>
                <span
                  className={`w-24 text-right font-bold tabular-nums ${a.passed ? "text-success" : ""}`}
                >
                  {a.score} %{a.passed ? " ✓" : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

async function Classroom({
  params,
  searchParams,
}: {
  params: PageProps<"/panel/cursos/[id]">["params"];
  searchParams: PageProps<"/panel/cursos/[id]">["searchParams"];
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, userId } = await requireUser(`/panel/cursos/${id}`);

  const [{ data, error }, assignments] = await Promise.all([
    supabase.rpc("get_course_curriculum", { p_course_id: id }),
    supabase
      .from("assignments")
      .select("id,title,due_at")
      .eq("course_id", id)
      .eq("status", "published")
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(50)
      .returns<Assignment[]>(),
  ]);
  if (error || !data) notFound();
  const cur = data as Curriculum;
  const modules = sortCurriculum(cur.modules ?? []).filter(
    (m) => m.lessons.length || m.quiz?.questions?.length,
  );
  const lessons = modules.flatMap((m) => m.lessons);
  const doneIds = new Set(
    (cur.progress ?? [])
      .filter((p) => p.status === "completed")
      .map((p) => p.lesson_id),
  );

  const tasks = assignments.data ?? [];
  const { data: subs } = tasks.length
    ? await supabase
        .from("assignment_submissions")
        .select("assignment_id,status")
        .eq("student_id", userId)
        .in(
          "assignment_id",
          tasks.map((t) => t.id),
        )
        .returns<Submission[]>()
    : { data: [] as Submission[] };
  const subBy = new Map((subs ?? []).map((s) => [s.assignment_id, s.status]));

  const wanted = typeof sp.leccion === "string" ? sp.leccion : null;
  const quizIndex =
    typeof sp.examen === "string"
      ? modules.findIndex(
          (m) => m.id === sp.examen && m.quiz?.questions?.length,
        )
      : -1;
  const quizModule =
    quizIndex >= 0
      ? (modules[quizIndex] as CurriculumModule & { quiz: StudentQuiz })
      : null;
  const current =
    lessons.find((l) => l.id === wanted) ??
    lessons.find((l) => !doneIds.has(l.id)) ??
    lessons[0];
  const idx = current ? lessons.indexOf(current) : -1;
  const prev = quizModule
    ? (quizModule.lessons.at(-1) ?? null)
    : idx > 0
      ? lessons[idx - 1]
      : null;
  const next = quizModule
    ? (modules.slice(quizIndex + 1).find((m) => m.lessons.length)?.lessons[0] ??
      null)
    : idx >= 0 && idx < lessons.length - 1
      ? lessons[idx + 1]
      : null;
  // Al terminar la última lección de un módulo con cuestionario, "Siguiente" lleva al cuestionario.
  const currentModule =
    !quizModule && current
      ? modules.find((m) => m.lessons.some((l) => l.id === current.id))
      : undefined;
  const quizAfter =
    currentModule?.quiz?.questions?.length &&
    currentModule.lessons.at(-1)?.id === current?.id
      ? currentModule
      : null;
  const pct = lessons.length
    ? Math.round(
        (lessons.filter((l) => doneIds.has(l.id)).length / lessons.length) *
          100,
      )
    : 0;
  const resources = (cur.resources ?? []).filter(
    (r) => isHttps(r.url) && (!r.lesson_id || r.lesson_id === current?.id),
  );
  const href = (l: CurriculumLesson) => `/panel/cursos/${id}?leccion=${l.id}`;

  return (
    <>
      <Link
        href="/panel/cursos"
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-paper"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Mis cursos
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <h1 className="text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">
          {cur.course.title}
        </h1>
        <div className="flex w-full max-w-xs items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso del curso"
          >
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-sm font-bold tabular-nums">{pct}%</span>
        </div>
      </div>

      {!current && !quizModule ? (
        <p className="mt-10 rounded-3xl border border-dashed border-line-strong p-8 text-lg">
          Tu maestro todavía está preparando las lecciones de este curso. Vuelve
          pronto.
        </p>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[300px_1fr]">
          <nav
            aria-label="Lecciones del curso"
            className="order-2 lg:order-1 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto"
          >
            <ol className="grid gap-6">
              {modules.map((m, mi) => (
                <li key={m.id}>
                  <p className="text-xs font-bold tracking-[0.12em] text-muted uppercase">
                    Módulo {mi + 1} · {m.title}
                  </p>
                  <ol className="mt-2 grid gap-1">
                    {m.lessons.map((l) => {
                      const active = !quizModule && l.id === current?.id;
                      const done = doneIds.has(l.id);
                      return (
                        <li key={l.id}>
                          <Link
                            href={href(l)}
                            aria-current={active ? "page" : undefined}
                            className={`flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${active ? "bg-surface-2 text-paper" : "text-muted hover:bg-surface hover:text-paper"}`}
                          >
                            {done ? (
                              <CheckCircle2
                                size={17}
                                className="mt-0.5 shrink-0 text-success"
                                aria-label="Completada"
                              />
                            ) : (
                              <Circle
                                size={17}
                                className={`mt-0.5 shrink-0 ${active ? "text-brand" : ""}`}
                                aria-hidden="true"
                              />
                            )}
                            <span className="min-w-0 flex-1 font-semibold">
                              {l.title}
                            </span>
                            {Boolean(l.duration_minutes) && (
                              <span className="shrink-0 text-xs tabular-nums">
                                {l.duration_minutes} min
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                    {m.quiz?.questions?.length ? (
                      <li>
                        {(() => {
                          const best = bestOf(m.quiz);
                          const active = quizModule?.id === m.id;
                          return (
                            <Link
                              href={`/panel/cursos/${id}?examen=${m.id}`}
                              aria-current={active ? "page" : undefined}
                              className={`flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${active ? "bg-surface-2 text-paper" : "text-muted hover:bg-surface hover:text-paper"}`}
                            >
                              {best?.passed ? (
                                <CheckCircle2
                                  size={17}
                                  className="mt-0.5 shrink-0 text-success"
                                  aria-label="Aprobado"
                                />
                              ) : (
                                <ClipboardCheck
                                  size={17}
                                  className={`mt-0.5 shrink-0 ${active ? "text-brand" : ""}`}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="min-w-0 flex-1 font-semibold">
                                Cuestionario
                              </span>
                              {best && (
                                <span className="shrink-0 text-xs tabular-nums">
                                  {best.score} %
                                </span>
                              )}
                            </Link>
                          );
                        })()}
                      </li>
                    ) : null}
                  </ol>
                </li>
              ))}
            </ol>
          </nav>

          <article className="order-1 min-w-0 lg:order-2">
            {quizModule ? (
              <QuizView module={quizModule} index={quizIndex} />
            ) : current ? (
              <>
                {(() => {
                  const Icon =
                    ICON[current.content_type as keyof typeof ICON] ?? FileText;
                  return (
                    <p className="flex items-center gap-2 text-xs font-bold tracking-[0.12em] text-brand uppercase">
                      <Icon size={15} aria-hidden="true" />{" "}
                      {LESSON_LABEL[current.content_type] ?? "Lección"}
                      {Boolean(current.duration_minutes) && (
                        <span className="text-muted">
                          · {current.duration_minutes} min
                        </span>
                      )}
                    </p>
                  );
                })()}
                <h2 className="mt-3 text-[clamp(1.5rem,3.5vw,2.25rem)] leading-tight font-black tracking-[-0.03em]">
                  {current.title}
                </h2>
                {current.description && (
                  <p className="mt-3 max-w-[68ch] text-muted">
                    {current.description}
                  </p>
                )}
                <div className="mt-8 grid">
                  <LessonBody lesson={current} />
                </div>

                {resources.length > 0 && (
                  <section aria-labelledby="t-recursos" className="mt-10">
                    <h3
                      id="t-recursos"
                      className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
                    >
                      Material de apoyo
                    </h3>
                    <ul className="mt-3 grid gap-2">
                      {resources.map((r) => (
                        <li key={r.id}>
                          <a
                            href={r.url!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline"
                          >
                            <Link2
                              size={15}
                              aria-hidden="true"
                              className="text-brand"
                            />{" "}
                            {r.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            ) : null}

            <div className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t border-line pt-6">
              {!quizModule && current ? (
                <LessonDone
                  key={current.id}
                  lessonId={current.id}
                  completed={doneIds.has(current.id)}
                />
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                {prev && (
                  <Link
                    href={href(prev)}
                    className="btn btn-ghost btn-sm"
                    aria-label={`Lección anterior: ${prev.title}`}
                  >
                    <ArrowLeft size={16} aria-hidden="true" /> Anterior
                  </Link>
                )}
                {quizAfter ? (
                  <Link
                    href={`/panel/cursos/${id}?examen=${quizAfter.id}`}
                    className="btn btn-ghost btn-sm"
                    aria-label={`Siguiente: cuestionario del módulo ${quizAfter.title}`}
                  >
                    Cuestionario <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                ) : (
                  next && (
                    <Link
                      href={href(next)}
                      className="btn btn-ghost btn-sm"
                      aria-label={`Siguiente lección: ${next.title}`}
                    >
                      Siguiente <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )
                )}
              </div>
            </div>
          </article>
        </div>
      )}

      {tasks.length > 0 && (
        <section aria-labelledby="t-tareas" className="mt-16">
          <h2
            id="t-tareas"
            className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
          >
            Tareas de este curso
          </h2>
          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {tasks.map((t) => {
              const st = subBy.get(t.id);
              return (
                <li key={t.id}>
                  <Link
                    href={`/panel/tareas/${t.id}`}
                    className="flex items-center gap-4 rounded-2xl border border-line p-4 transition-colors hover:border-line-strong"
                  >
                    <ClipboardList
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-brand"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">
                        {t.title}
                      </span>
                      <span className="text-sm text-muted first-letter:uppercase">
                        {t.due_at
                          ? `Entrega: ${dateTime(t.due_at)}`
                          : "Sin fecha límite"}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-xs font-bold ${st === "reviewed" ? "text-success" : st ? "text-muted" : "text-brand"}`}
                    >
                      {st === "reviewed"
                        ? "Calificada"
                        : st
                          ? "Entregada"
                          : "Pendiente"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

export default function ClassroomPage(props: PageProps<"/panel/cursos/[id]">) {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}
    >
      <Classroom params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

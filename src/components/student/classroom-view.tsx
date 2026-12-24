import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  ClipboardList,
  Download,
  Dumbbell,
  ExternalLink,
  FileText,
  Headphones,
  Hourglass,
  Link2,
  Lock,
  Radio,
  SquarePlay,
} from "lucide-react";
import { LessonDone, type LessonGate } from "@/components/panel/lesson-done";
import { QuizTaker } from "@/components/panel/quiz-taker";
import { dateTime } from "@/lib/panel";
import {
  isHttps,
  LESSON_LABEL,
  sortCurriculum,
  taskPassed,
  videoEmbed,
  type Curriculum,
  type CurriculumLesson,
  type CurriculumModule,
  type StudentQuiz,
} from "@/lib/student";

const ICON = {
  video: SquarePlay,
  audio: Headphones,
  pdf: FileText,
  text: FileText,
  live: Radio,
  exercise: Dumbbell,
} as const;

export type ClassroomTask = {
  id: string;
  title: string;
  due_at: string | null;
  max_score: number;
  module_id: string | null;
};
export type ClassroomSubmission = {
  assignment_id: string;
  status: string;
  score: number | null;
};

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
        <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-surface"
          data-lesson-player
        >
          <iframe
            src={embed}
            title={lesson.title}
            className="size-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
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

const LABEL =
  "text-xs font-bold tracking-[0.12em] text-muted uppercase";
const ROW =
  "flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors";
const quizCount = (m: CurriculumModule) =>
  m.quiz ? (m.quiz.question_count ?? m.quiz.questions?.length ?? 0) : 0;

/** Qué puede hacer el estudiante con el botón de completar en esta lección. */
function gateOf(
  l: CurriculumLesson,
  lessons: CurriculumLesson[],
  done: Set<string>,
  attended: number,
): LessonGate {
  if (l.content_type === "live") {
    const used = lessons.filter(
      (x) => x.content_type === "live" && done.has(x.id),
    ).length;
    return attended > used ? { kind: "ready" } : { kind: "live" };
  }
  if (!l.content?.trim()) return { kind: "empty" };
  const content = l.content.trim();
  const player =
    (l.content_type === "video" || l.content_type === "audio") &&
    isHttps(content);
  return {
    kind: "time",
    needed: l.needed ?? 0,
    spent: l.spent ?? 0,
    mode: player
      ? "player"
      : l.content_type === "pdf" || (isHttps(content) && !/\s/.test(content))
        ? "outside"
        : "reading",
    media: l.content_type === "audio" ? "audio" : "video",
  };
}

/** Por qué está cerrado un módulo, dicho para el estudiante. */
function lockReason(modules: CurriculumModule[], index: number) {
  const m = modules[index];
  if (m.open !== false) return "Termina la lección anterior para abrir esta.";
  if (m.wait === "teacher")
    return "Tu maestro abrirá este módulo cuando llegue a él en las clases.";
  const before = modules.slice(0, index).find((x) => !x.passed);
  if (!before) return "Este módulo todavía no está abierto.";
  const n = modules.indexOf(before) + 1;
  const what = [
    before.lessons.some((l) => !l.done) && "las lecciones",
    quizCount(before) > 0 &&
      !before.quiz?.attempts?.some((a) => a.passed) &&
      "el cuestionario",
    before.tasksOk === false && "las tareas",
  ].filter(Boolean) as string[];
  const list =
    what.length > 1
      ? `${what.slice(0, -1).join(", ")} y ${what.at(-1)}`
      : what[0];
  return list
    ? `Se abre cuando termines ${list} del módulo ${n}.`
    : `Se abre cuando apruebes el módulo ${n}.`;
}

function Locked({ title, reason }: { title: string; reason: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-3xl border border-line bg-ink-soft p-7 md:p-10">
      <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-brand">
        <Lock size={20} aria-hidden="true" />
      </span>
      <h2 className="text-[clamp(1.5rem,3.5vw,2.25rem)] leading-tight font-black tracking-[-0.03em]">
        {title}
      </h2>
      <p className="max-w-[52ch] text-lg text-muted">{reason}</p>
    </div>
  );
}

/** Estado del certificado: aprobado, en revisión o lo que falta. */
function CertificatePanel({
  access,
  finished,
}: {
  access: NonNullable<Curriculum["access"]>;
  finished: boolean;
}) {
  if (access.certificateId)
    return (
      <section className="mt-16 flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-brand p-6 text-on-brand md:p-8">
        <div>
          <h2 className="display text-[1.8rem]">Tu certificado está listo</h2>
          <p className="mt-2 font-medium">
            Aprobaste el curso. Ya puedes verlo y descargarlo.
          </p>
        </div>
        <Link
          href={`/panel/certificados/${access.certificateId}`}
          className="btn btn-light"
        >
          <Award size={18} aria-hidden="true" /> Ver certificado
        </Link>
      </section>
    );
  if (finished) return null;
  return (
    <section className="mt-16 rounded-3xl border border-line bg-ink-soft p-6 md:p-8">
      <h2 className="display flex items-center gap-3 text-[1.6rem]">
        {access.awaitingApproval ? (
          <Hourglass size={22} aria-hidden="true" className="text-brand" />
        ) : (
          <Award size={22} aria-hidden="true" className="text-brand" />
        )}
        {access.awaitingApproval ? "En revisión" : "Tu certificado"}
      </h2>
      {access.awaitingApproval ? (
        <p className="mt-3 max-w-[60ch] text-muted">
          Completaste todo el curso. Tu maestro va a revisar tu trabajo y
          aprobar tu certificado; te avisaremos cuando esté listo.
        </p>
      ) : (
        <>
          <p className="mt-3 text-muted">
            Tu maestro lo aprueba cuando completes esto:
          </p>
          <ul className="mt-4 grid gap-2">
            {access.missing.map((m) => (
              <li key={m} className="flex items-start gap-3">
                <Circle
                  size={16}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-muted"
                />
                {m}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const taskState = (t: ClassroomTask, s: ClassroomSubmission | undefined) => {
  if (!s) return { text: "Pendiente", tone: "text-brand" };
  if (s.status !== "reviewed") return { text: "Entregada", tone: "text-muted" };
  return taskPassed(s, t.max_score)
    ? { text: "Aprobada", tone: "text-success" }
    : { text: "Vuelve a entregarla", tone: "text-danger" };
};

/** Aula del estudiante: lecciones en orden, con candado en lo que todavía no puede abrir. */
export function ClassroomView({
  curriculum: cur,
  tasks,
  submissions,
  lessonId,
  quizId,
}: {
  curriculum: Curriculum;
  tasks: ClassroomTask[];
  submissions: ClassroomSubmission[];
  lessonId: string | null;
  quizId: string | null;
}) {
  const id = cur.course.id;
  const doneIds = new Set(
    (cur.progress ?? [])
      .filter((p) => p.status === "completed")
      .map((p) => p.lesson_id),
  );
  const modules = sortCurriculum(cur.modules ?? [])
    .filter((m) => m.lessons.length || quizCount(m))
    .map((m) => ({
      ...m,
      lessons: m.lessons.map((l) => ({ ...l, done: doneIds.has(l.id) })),
    }));
  const lessons = modules.flatMap((m) => m.lessons);
  const isOpen = (l: CurriculumLesson) => l.open !== false;
  const moduleIndex = (l: CurriculumLesson) =>
    modules.findIndex((m) => m.id === l.module_id);
  const subBy = new Map(submissions.map((s) => [s.assignment_id, s]));

  const quizIndex = quizId
    ? modules.findIndex((m) => m.id === quizId && quizCount(m))
    : -1;
  const quizModule =
    quizIndex >= 0
      ? (modules[quizIndex] as CurriculumModule & { quiz: StudentQuiz })
      : null;
  const current =
    lessons.find((l) => l.id === lessonId) ??
    lessons.find((l) => !l.done && isOpen(l)) ??
    lessons.find((l) => !l.done) ??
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
    !quizModule && current ? modules[moduleIndex(current)] : undefined;
  const quizAfter =
    currentModule &&
    quizCount(currentModule) &&
    currentModule.lessons.at(-1)?.id === current?.id
      ? currentModule
      : null;
  const pct = lessons.length
    ? Math.round(
        (lessons.filter((l) => l.done).length / lessons.length) * 100,
      )
    : 0;
  const resources = (cur.resources ?? []).filter(
    (r) => isHttps(r.url) && (!r.lesson_id || r.lesson_id === current?.id),
  );
  const href = (l: CurriculumLesson) => `/panel/cursos/${id}?leccion=${l.id}`;
  // Lo que sigue después de hacer esta lección (o aprobar este cuestionario) y aún está cerrado.
  const nextLocked =
    !quizAfter && next && !isOpen(next) && (quizModule || current?.done)
      ? lockReason(modules, moduleIndex(next))
      : null;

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
              {modules.map((m, mi) => {
                const best = m.quiz ? bestOf(m.quiz) : null;
                const quizActive = quizModule?.id === m.id;
                const closed = m.open === false;
                return (
                  <li key={m.id}>
                    <p className={`${LABEL} flex items-start gap-2`}>
                      {closed && (
                        <Lock
                          size={13}
                          aria-label="Cerrado"
                          className="mt-px shrink-0"
                        />
                      )}
                      <span className="min-w-0">
                        Módulo {mi + 1} · {m.title}
                      </span>
                    </p>
                    {closed && (
                      <p className="mt-1.5 text-sm text-muted">
                        {lockReason(modules, mi)}
                      </p>
                    )}
                    <ol className="mt-2 grid gap-1">
                      {m.lessons.map((l) => {
                        const active = !quizModule && l.id === current?.id;
                        const minutes = Boolean(l.duration_minutes) && (
                          <span className="shrink-0 text-xs tabular-nums">
                            {l.duration_minutes} min
                          </span>
                        );
                        return (
                          <li key={l.id}>
                            {isOpen(l) ? (
                              <Link
                                href={href(l)}
                                aria-current={active ? "page" : undefined}
                                className={`${ROW} ${active ? "bg-surface-2 text-paper" : "text-muted hover:bg-surface hover:text-paper"}`}
                              >
                                {l.done ? (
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
                                {minutes}
                              </Link>
                            ) : (
                              <p
                                className={`${ROW} ${active ? "bg-surface-2" : ""} text-muted-2`}
                              >
                                <Lock
                                  size={17}
                                  className="mt-0.5 shrink-0"
                                  aria-label="Cerrada"
                                />
                                <span className="min-w-0 flex-1 font-semibold">
                                  {l.title}
                                </span>
                                {minutes}
                              </p>
                            )}
                          </li>
                        );
                      })}
                      {quizCount(m) > 0 && (
                        <li>
                          {m.quiz?.open === false ? (
                            <p className={`${ROW} text-muted-2`}>
                              <Lock
                                size={17}
                                className="mt-0.5 shrink-0"
                                aria-label="Cerrado"
                              />
                              <span className="min-w-0 flex-1 font-semibold">
                                Cuestionario
                              </span>
                            </p>
                          ) : (
                            <Link
                              href={`/panel/cursos/${id}?examen=${m.id}`}
                              aria-current={quizActive ? "page" : undefined}
                              className={`${ROW} ${quizActive ? "bg-surface-2 text-paper" : "text-muted hover:bg-surface hover:text-paper"}`}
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
                                  className={`mt-0.5 shrink-0 ${quizActive ? "text-brand" : ""}`}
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
                          )}
                        </li>
                      )}
                    </ol>
                  </li>
                );
              })}
            </ol>
          </nav>

          <article className="order-1 min-w-0 lg:order-2">
            {quizModule ? (
              quizModule.quiz.open === false ? (
                <Locked
                  title={quizModule.quiz.title}
                  reason={
                    quizModule.open === false
                      ? lockReason(modules, quizIndex)
                      : "Completa las lecciones del módulo para presentar este cuestionario."
                  }
                />
              ) : (
                <QuizView module={quizModule} index={quizIndex} />
              )
            ) : current && !isOpen(current) ? (
              <Locked
                title={current.title}
                reason={lockReason(modules, moduleIndex(current))}
              />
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
                    <h3 id="t-recursos" className={LABEL}>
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
              {!quizModule && current && isOpen(current) ? (
                <LessonDone
                  key={current.id}
                  lessonId={current.id}
                  completed={Boolean(current.done)}
                  gate={gateOf(
                    current,
                    lessons,
                    doneIds,
                    cur.access?.classesAttended ?? 0,
                  )}
                />
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                {prev && isOpen(prev) && (
                  <Link
                    href={href(prev)}
                    className="btn btn-ghost btn-sm"
                    aria-label={`Lección anterior: ${prev.title}`}
                  >
                    <ArrowLeft size={16} aria-hidden="true" /> Anterior
                  </Link>
                )}
                {quizAfter ? (
                  quizAfter.quiz?.open !== false && (
                    <Link
                      href={`/panel/cursos/${id}?examen=${quizAfter.id}`}
                      className="btn btn-primary btn-sm"
                      aria-label={`Siguiente: cuestionario del módulo ${quizAfter.title}`}
                    >
                      Cuestionario <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )
                ) : (
                  next &&
                  isOpen(next) && (
                    <Link
                      href={href(next)}
                      className={`btn btn-sm ${current?.done || quizModule ? "btn-primary" : "btn-ghost"}`}
                      aria-label={`Siguiente lección: ${next.title}`}
                    >
                      Siguiente <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )
                )}
              </div>
            </div>
            {nextLocked && (
              <p className="mt-5 flex items-start gap-3 text-sm text-muted">
                <Lock
                  size={16}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                {nextLocked}
              </p>
            )}
          </article>
        </div>
      )}

      {tasks.length > 0 && (
        <section aria-labelledby="t-tareas" className="mt-16">
          <h2 id="t-tareas" className={LABEL}>
            Tareas de este curso
          </h2>
          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {tasks.map((t) => {
              const mi = modules.findIndex((m) => m.id === t.module_id);
              const closed = mi >= 0 && modules[mi].open === false;
              const st = taskState(t, subBy.get(t.id));
              const text = (
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{t.title}</span>
                  <span className="block text-sm text-muted first-letter:uppercase">
                    {closed
                      ? `Se abre con el módulo ${mi + 1}`
                      : t.due_at
                        ? `Entrega: ${dateTime(t.due_at)}`
                        : "Sin fecha límite"}
                  </span>
                </span>
              );
              return (
                <li key={t.id} className="min-w-0">
                  {closed ? (
                    <p className="flex items-center gap-4 rounded-2xl border border-line p-4 text-muted">
                      <Lock size={18} aria-hidden="true" className="shrink-0" />
                      {text}
                    </p>
                  ) : (
                    <Link
                      href={`/panel/tareas/${t.id}`}
                      className="flex items-center gap-4 rounded-2xl border border-line p-4 transition-colors hover:border-line-strong"
                    >
                      <ClipboardList
                        size={18}
                        aria-hidden="true"
                        className="shrink-0 text-brand"
                      />
                      {text}
                      <span
                        className={`max-w-[35%] shrink-0 text-right text-xs font-bold ${st.tone}`}
                      >
                        {st.text}
                      </span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {cur.access && lessons.length > 0 && (
        <CertificatePanel
          access={cur.access}
          finished={cur.enrollment?.status === "completed"}
        />
      )}
    </>
  );
}

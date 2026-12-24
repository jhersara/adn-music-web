import "server-only";

/** Datos del aula del estudiante (salen de la función get_course_curriculum de la base). */
export type CurriculumLesson = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  content_type: string;
  content: string | null;
  duration_minutes: number | null;
  sort_order: number;
  created_at: string;
  /** false = todavía no la puede abrir; la base manda content en null. */
  open?: boolean;
  /** Segundos que debe dedicarle antes de completarla, y los que lleva. */
  needed?: number;
  spent?: number;
  done?: boolean;
};
export type CurriculumModule = {
  id: string;
  title: string;
  description: string | null;
  sort_order: number;
  created_at: string;
  lessons: CurriculumLesson[];
  quiz?: StudentQuiz | null;
  open?: boolean;
  /** Qué espera un módulo cerrado: aprobar lo anterior o que el maestro lo abra. */
  wait?: "previous" | "teacher" | null;
  passed?: boolean;
  tasksOk?: boolean;
};
export type QuizAttempt = {
  id: string;
  score: number;
  correct_count: number;
  total_questions: number;
  passed: boolean;
  submitted_at: string;
};
/** Cuestionario tal como lo ve el estudiante: la base quita la respuesta correcta de cada pregunta. */
export type StudentQuiz = {
  id: string;
  title: string;
  instructions: string | null;
  passing_score: number;
  max_attempts: number | null;
  questions: {
    id: string;
    prompt: string;
    options: { id: string; text: string }[];
  }[];
  attempts: QuizAttempt[];
  open?: boolean;
  question_count?: number;
};
export type CurriculumResource = {
  id: string;
  title: string;
  type: string | null;
  url: string | null;
  lesson_id: string | null;
};
export type LessonProgress = {
  lesson_id: string;
  status: string;
  completed_at: string | null;
};
export type Curriculum = {
  course: { id: string; title: string; teacher_id: string | null };
  enrollment: { id: string; status: string; progress_percent: number } | null;
  modules: CurriculumModule[];
  resources: CurriculumResource[];
  progress: LessonProgress[];
  access?: {
    teacherOpens: boolean;
    classesAttended: number;
    /** Lo que falta para el certificado, en palabras. */
    missing: string[];
    awaitingApproval: boolean;
    certificateId: string | null;
  } | null;
};

/** Una tarea se aprueba con el 60 % de la nota (3 sobre 5). La regla que vale es la de la base (private.assignment_passed). */
export const PASS_RATIO = 0.6;
export const taskPassed = (
  s: { status: string; score: number | null } | undefined,
  max: number | null,
) =>
  s?.status === "reviewed" &&
  s.score != null &&
  s.score >= (max ?? 5) * PASS_RATIO;

/** Qué espera un curso para seguir: que aprueben el certificado, que el maestro abra el módulo o que el estudiante apruebe algo. */
export type CourseWaiting = "review" | "teacher" | "approve" | null;
export const WAITING_TEXT: Record<NonNullable<CourseWaiting>, string> = {
  review: "Tu maestro está revisando tu certificado",
  teacher: "Tu maestro abrirá el próximo módulo",
  approve: "Te falta aprobar un cuestionario o una tarea",
};

const byOrder = (
  a: { sort_order: number; created_at: string },
  b: { sort_order: number; created_at: string },
) =>
  Number(a.sort_order) - Number(b.sort_order) ||
  a.created_at.localeCompare(b.created_at);

/** Ordena módulos y lecciones por número (la base los ordena como texto: "10" quedaría antes que "2"). */
export function sortCurriculum(modules: CurriculumModule[]) {
  return [...modules]
    .sort(byOrder)
    .map((m) => ({ ...m, lessons: [...(m.lessons ?? [])].sort(byOrder) }));
}

/** Enlace de YouTube o Vimeo → dirección para incrustar el reproductor. Cualquier otra cosa → null. */
export function videoEmbed(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let yt: string | null = null;
  if (host === "youtu.be") yt = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com")
    yt =
      u.searchParams.get("v") ??
      u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1] ??
      null;
  if (yt && /^[\w-]{11}$/.test(yt))
    return `https://www.youtube-nocookie.com/embed/${yt}?rel=0&enablejsapi=1`;
  const vimeo =
    host === "vimeo.com"
      ? u.pathname.match(/^\/(\d{6,12})/)?.[1]
      : host === "player.vimeo.com"
        ? u.pathname.match(/^\/video\/(\d{6,12})/)?.[1]
        : null;
  return vimeo ? `https://player.vimeo.com/video/${vimeo}` : null;
}

export const isHttps = (v: string | null | undefined): v is string =>
  Boolean(v && /^https:\/\/\S+$/.test(v.trim()));

export const LESSON_LABEL: Record<string, string> = {
  video: "Video",
  audio: "Audio",
  pdf: "PDF",
  text: "Lectura",
  live: "Clase en vivo",
  exercise: "Ejercicio",
};

/** Preguntas del cuestionario de un módulo (0 = no tiene). */
export const quizCount = (m: CurriculumModule) =>
  m.quiz ? (m.quiz.question_count ?? m.quiz.questions?.length ?? 0) : 0;

/** Por qué está cerrado un módulo, dicho para el estudiante. */
export function lockReason(modules: CurriculumModule[], index: number) {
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

import "server-only";
import type { MyTask } from "@/components/student/my-tasks";
import { hourLabel } from "@/lib/agenda";
import { addDays, dayKey, dayTitle, minutesOfDay } from "@/lib/calendar";
import { dateTime } from "@/lib/panel";
import { PASS_RATIO, taskPassed } from "@/lib/student";
import { SUBMISSION_LABELS } from "@/lib/teacher-labels";

export type AssignmentRow = {
  id: string;
  title: string;
  instructions: string | null;
  due_at: string | null;
  max_score: number | null;
  submission_type: string;
  course_id: string;
  module_id: string | null;
  course: { title: string } | null;
};
export type SubmissionRow = {
  assignment_id: string;
  content: string | null;
  file_key: string | null;
  mime_type: string | null;
  status: string;
  submitted_at: string;
  score: number | null;
  feedback: string | null;
};

const HOUR = 3_600_000;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const longDay = (key: string) => dayTitle(key, { day: "numeric", month: "long" });

/** 4.5 → "4,5"; en notas sobre 100 no se fuerza el decimal. */
export const gradeText = (n: number, max: number) =>
  n.toLocaleString("es-CO", {
    minimumFractionDigits: max <= 10 ? 1 : 0,
    maximumFractionDigits: 2,
  });

/** "hoy", "ayer" o "el 22 de diciembre". */
function pastDay(iso: string, now: number) {
  const day = dayKey(iso);
  const today = dayKey(now);
  if (day === today) return "hoy";
  return day === addDays(today, -1) ? "ayer" : `el ${longDay(day)}`;
}
/** "Mañana, 8 p. m.", "Domingo, 8 p. m." o "15 de enero, 8 p. m.". */
function dueLabel(iso: string, now: number) {
  const day = dayKey(iso);
  const today = dayKey(now);
  const name =
    day === today
      ? "Hoy"
      : day === addDays(today, 1)
        ? "Mañana"
        : day < addDays(today, 7)
          ? cap(dayTitle(day, { weekday: "long" }))
          : longDay(day);
  return `${name}, ${hourLabel(minutesOfDay(iso)).replaceAll(" ", "\u00a0")}`;
}

/** Una tarea y su entrega, listas para «Mis tareas». `canSend` es false cuando el curso ya terminó. */
export function toMyTask(
  a: AssignmentRow,
  s: SubmissionRow | undefined,
  o: { now: number; canSend: boolean; teacher: string | null; fileUrl: string | null },
): MyTask {
  const max = Number(a.max_score ?? 5);
  const graded = s?.status === "reviewed";
  const score = graded ? Number(s.score ?? 0) : null;
  const due = a.due_at ? new Date(a.due_at).getTime() : null;
  const past = due !== null && due < o.now;
  const state: MyTask["state"] = !s
    ? past
      ? "overdue"
      : "pending"
    : graded
      ? taskPassed(s, max)
        ? "approved"
        : "repeat"
      : "sent";
  const grade = score === null ? null : gradeText(score, max);
  const full = grade && (max === 5 ? grade : `${grade} de ${max}`);
  return {
    id: a.id,
    title: a.title,
    course: a.course?.title ?? "tu curso",
    teacher: o.teacher,
    type: a.submission_type,
    label: SUBMISSION_LABELS[a.submission_type] ?? "Entrega",
    text: a.instructions?.trim() || null,
    state,
    todo: o.canSend && state !== "sent" && state !== "approved",
    canSend: o.canSend && state !== "approved",
    when:
      state === "approved"
        ? `Aprobada con ${full}`
        : state === "repeat"
          ? `Sacaste ${full}${o.canSend ? ": repítela" : ""}`
          : state === "sent"
            ? `Entregada ${pastDay(s!.submitted_at, o.now)}`
            : state === "overdue"
              ? `Venció ${pastDay(a.due_at!, o.now)}`
              : a.due_at
                ? dueLabel(a.due_at, o.now)
                : "Sin fecha límite",
    grade,
    pass: `${gradeText(max * PASS_RATIO, max).replace(/,0$/, "")} de ${max}`,
    past,
    feedback: graded ? s.feedback?.trim() || null : null,
    sent: s
      ? {
          at: dateTime(s.submitted_at),
          late: due !== null && new Date(s.submitted_at).getTime() > due,
          text: s.content,
          hasFile: Boolean(s.file_key),
          fileUrl: o.fileUrl,
          mime: s.mime_type,
        }
      : null,
  };
}

/**
 * Orden de los casetes: lo que se entrega en los próximos dos días, lo vencido (lo más reciente antes),
 * lo que hay que repetir, lo demás por fecha y al final lo que no tiene. Entre las entregadas, la última primero.
 */
export function taskOrder(a: AssignmentRow, s: SubmissionRow | undefined, t: MyTask, now: number): [number, number] {
  if (!t.todo) return [9, s ? -new Date(s.submitted_at).getTime() : 0];
  if (t.state === "repeat") return [2, 0];
  if (!a.due_at) return [4, 0];
  const due = new Date(a.due_at).getTime();
  if (due < now) return [1, -due];
  return [due - now < 48 * HOUR ? 0 : 3, due];
}

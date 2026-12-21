/**
 * Agenda del maestro: tipos y utilidades puras (sirven en el servidor y en el navegador).
 * Todo en hora de Colombia: días como "AAAA-MM-DD" y horas como minutos desde la medianoche.
 */
import { addDays, dayKey, minutesOfDay, weekday } from "@/lib/calendar";

export type Tone = "brand" | "paper" | "green";
export type AgendaKind = "grupal" | "individual" | "entrega";
export type AgendaStatus = "programada" | "dada" | "cancelada";

export type AgendaCourse = {
  id: string;
  title: string;
  tone: Tone;
  students: string[];
};
export type AgendaStudent = { id: string; name: string; courseId: string };
export type AgendaEvent = {
  /** Único en la agenda: "s-<id>" para clases y "t-<id>" para entregas. */
  id: string;
  /** Id real en la base. */
  ref: string;
  day: string;
  start: number;
  mins: number;
  courseId: string | null;
  kind: AgendaKind;
  title: string;
  status: AgendaStatus;
  student?: string | null;
  link?: string | null;
  location?: string | null;
  note?: string | null;
  href: string;
  /** Vista del estudiante. */
  teacher?: string | null;
  attendance?: AgendaAttendance | null;
  /** Entregas del estudiante: si ya la envió y su nota. */
  sent?: boolean;
  grade?: string | null;
};
export type AgendaAttendance = "present" | "late" | "absent" | "excused";
export type Now = { day: string; min: number };

const TONES: Tone[] = ["brand", "paper", "green"];
export const toneAt = (i: number) => TONES[i % TONES.length];

export const TONE: Record<Tone, { bar: string; ring: string }> = {
  brand: { bar: "bg-brand", ring: "border-brand" },
  paper: { bar: "bg-paper", ring: "border-paper" },
  green: { bar: "bg-success", ring: "border-success" },
};

export const nowOf = (ms: number): Now => ({
  day: dayKey(ms),
  min: minutesOfDay(new Date(ms).toISOString()),
});

export const weekStart = (key: string) => addDays(key, -weekday(key));
export const addMonths = (key: string, n: number) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
};
/** Las 42 casillas (6 semanas, de lunes a domingo) del mes que contiene `key`. */
export const monthCells = (key: string) => {
  const from = weekStart(`${key.slice(0, 8)}01`);
  return Array.from({ length: 42 }, (_, i) => addDays(from, i));
};

const fmt = (key: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-CO", { ...opts, timeZone: "UTC" }).format(
    new Date(Date.parse(`${key}T00:00:00Z`)),
  );
export const longDay = (key: string) =>
  fmt(key, { weekday: "long", day: "numeric", month: "long" });
export const weekdayName = (key: string) => fmt(key, { weekday: "long" });
export const monthName = (key: string) => fmt(key, { month: "long" });
export const monthYear = (key: string) =>
  fmt(key, { month: "long", year: "numeric" });
export const WEEKDAY_LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

/** 1110 → "6:30 p. m." */
export const hourLabel = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "a. m." : "p. m."}`;
};
export const hourRange = (e: Pick<AgendaEvent, "start" | "mins">) =>
  `${hourLabel(e.start)} – ${hourLabel(e.start + e.mins)}`;
export const duration = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
};
/** 1110 → "18:30", para los campos de hora. */
export const hhmm = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export const isPast = (e: AgendaEvent, now: Now) =>
  e.day < now.day || (e.day === now.day && e.start + e.mins <= now.min);
/** Ya pasó y nadie la marcó como dada. */
export const isOverdue = (e: AgendaEvent, now: Now) =>
  e.kind !== "entrega" && e.status === "programada" && isPast(e, now);
export const hasStarted = (e: AgendaEvent, now: Now) =>
  e.day < now.day || (e.day === now.day && e.start <= now.min);
export const isLive = (e: AgendaEvent, now: Now) =>
  e.kind !== "entrega" &&
  e.status === "programada" &&
  hasStarted(e, now) &&
  !isPast(e, now);

export const byStart = (a: AgendaEvent, b: AgendaEvent) =>
  a.day.localeCompare(b.day) || a.start - b.start;

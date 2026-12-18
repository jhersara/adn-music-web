/**
 * Fechas del calendario en hora de Colombia (UTC−5 todo el año, sin horario de verano).
 * Los días se manejan como texto "AAAA-MM-DD" para no depender de la zona horaria del servidor.
 */
const OFFSET = 5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export type CalendarView = "mes" | "semana";
export type CalendarKind = "class" | "private" | "task" | "meeting";
export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end?: string | null;
  kind: CalendarKind;
  /** done: ya pasó y se cerró · cancelled · overdue: pasó sin cerrarse */
  state?: "done" | "cancelled" | "overdue";
  detail?: string;
  href?: string;
};

export const dayKey = (iso: string | number) => new Date(new Date(iso).getTime() - OFFSET).toISOString().slice(0, 10);
export const todayKey = (nowMs: number) => dayKey(nowMs);
const toUtc = (key: string) => Date.parse(`${key}T00:00:00Z`);
export const addDays = (key: string, n: number) => new Date(toUtc(key) + n * DAY).toISOString().slice(0, 10);
/** Lunes = 0 … domingo = 6 */
export const weekday = (key: string) => (new Date(toUtc(key)).getUTCDay() + 6) % 7;
export const minutesOfDay = (iso: string) => {
  const d = new Date(new Date(iso).getTime() - OFFSET);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
/** Inicio del día (hora Colombia) como instante ISO, para consultar la base. */
export const dayStartIso = (key: string) => new Date(toUtc(key) + OFFSET).toISOString();

/** Lee ?vista= y ?fecha= de la URL y calcula qué días se muestran. */
export function calendarRange(sp: Record<string, string | string[] | undefined>, nowMs: number) {
  const view: CalendarView = sp.vista === "semana" ? "semana" : "mes";
  const raw = typeof sp.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha) && !Number.isNaN(toUtc(sp.fecha)) ? sp.fecha : todayKey(nowMs);
  const today = todayKey(nowMs);
  if (view === "semana") {
    const from = addDays(raw, -weekday(raw));
    return { view, focus: raw, today, from, days: 7, to: addDays(from, 7), prev: addDays(raw, -7), next: addDays(raw, 7) };
  }
  const first = `${raw.slice(0, 8)}01`;
  const from = addDays(first, -weekday(first));
  const [y, m] = raw.split("-").map(Number);
  const prevMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return { view, focus: raw, today, from, days: 42, to: addDays(from, 42), prev: prevMonth, next: nextMonth };
}
export type CalendarRange = ReturnType<typeof calendarRange>;

const TZ = "America/Bogota";
export const monthTitle = (key: string) =>
  new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(toUtc(key)));
export const dayTitle = (key: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { ...opts, timeZone: "UTC" }).format(new Date(toUtc(key)));
/** Hora corta de 24 h ("18:30") para las etiquetas pequeñas del mes. */
export const shortClock = (iso: string) => new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ }).format(new Date(iso));
export const clock = (iso: string) => new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(iso));

type SessionRow = { id: string; title: string; starts_at: string; ends_at: string | null; status: string; student_id?: string | null };

/** Clase de la base → evento del calendario. `flagOverdue`: resalta las clases que ya pasaron sin marcarse como dadas (vista del maestro y del admin). */
export function sessionEvent(s: SessionRow, nowMs: number, extra: { detail?: string; href?: string; flagOverdue?: boolean } = {}): CalendarEvent {
  const ended = new Date(s.ends_at ?? s.starts_at).getTime() < nowMs;
  return {
    id: `s-${s.id}`,
    title: s.title,
    start: s.starts_at,
    end: s.ends_at,
    kind: s.student_id ? "private" : "class",
    state: s.status === "cancelled" ? "cancelled" : s.status === "completed" ? "done" : ended ? (extra.flagOverdue ? "overdue" : "done") : undefined,
    detail: extra.detail,
    href: extra.href,
  };
}

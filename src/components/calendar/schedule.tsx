import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays,
  clock,
  dayKey,
  dayTitle,
  minutesOfDay,
  monthTitle,
  shortClock,
  type CalendarEvent,
  type CalendarKind,
  type CalendarRange,
} from "@/lib/calendar";

/** Calendario de clases y actividades: vista de mes y de semana, en hora de Colombia. Sin JavaScript: se navega con enlaces. */

const KIND: Record<CalendarKind, { label: string; chip: string; dot: string }> = {
  class: { label: "Clase grupal", chip: "bg-brand text-on-brand", dot: "bg-brand" },
  private: { label: "Clase individual", chip: "bg-paper text-ink", dot: "bg-paper" },
  task: { label: "Entrega de tarea", chip: "border border-dashed border-line-strong bg-ink text-paper", dot: "border border-paper" },
  meeting: { label: "Reunión", chip: "bg-surface-3 text-paper", dot: "bg-muted" },
};
const STATE = { done: "opacity-55", cancelled: "opacity-40 line-through", overdue: "ring-2 ring-brand ring-offset-2 ring-offset-ink" } as const;
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const HOUR_REM = 3.25;

type Props = {
  range: CalendarRange;
  events: CalendarEvent[];
  basePath: string;
  /** Parámetros que se conservan al navegar (por ejemplo, un filtro). */
  keep?: Record<string, string | undefined>;
  nowMs: number;
  /** Botones extra junto a la navegación. */
  actions?: ReactNode;
};

function url(basePath: string, keep: Props["keep"], vista: string, fecha: string) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(keep ?? {})) if (v) q.set(k, v);
  q.set("vista", vista);
  q.set("fecha", fecha);
  return `${basePath}?${q}`;
}

function Chip({ e, compact }: { e: CalendarEvent; compact?: boolean }) {
  const cls = `block truncate rounded-md px-1.5 py-0.5 text-[11px] leading-snug font-bold ${KIND[e.kind].chip} ${e.state ? STATE[e.state] : ""}`;
  const text = (
    <>
      <span className="tabular-nums opacity-75">{shortClock(e.start)}</span> {compact ? "" : e.title}
    </>
  );
  const label = `${KIND[e.kind].label}: ${e.title}, ${clock(e.start)}${e.detail ? ` · ${e.detail}` : ""}`;
  return e.href ? (
    <Link href={e.href} className={`${cls} hover:brightness-110`} title={label} aria-label={label}>
      {text}
    </Link>
  ) : (
    <span className={cls} title={label}>
      {text}
    </span>
  );
}

function Legend({ events }: { events: CalendarEvent[] }) {
  const kinds = (Object.keys(KIND) as CalendarKind[]).filter((k) => events.some((e) => e.kind === k));
  if (!kinds.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted" aria-label="Convenciones">
      {kinds.map((k) => (
        <li key={k} className="flex items-center gap-2">
          <span className={`size-2.5 rounded-full ${KIND[k].dot}`} aria-hidden="true" /> {KIND[k].label}
        </li>
      ))}
    </ul>
  );
}

function byDay(events: CalendarEvent[]) {
  const map = new Map<string, CalendarEvent[]>();
  for (const e of [...events].sort((a, b) => a.start.localeCompare(b.start))) {
    const k = dayKey(e.start);
    map.set(k, [...(map.get(k) ?? []), e]);
  }
  return map;
}

function MonthGrid({ range, events, basePath, keep }: Props) {
  const days = byDay(events);
  const month = range.focus.slice(0, 7);
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-ink-soft">
      <div className="grid grid-cols-7 border-b border-line">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-2 py-3 text-center text-[11px] font-bold tracking-[0.1em] text-muted uppercase">
            {d}
          </div>
        ))}
      </div>
      <ol className="grid grid-cols-7">
        {Array.from({ length: range.days }, (_, i) => {
          const key = addDays(range.from, i);
          const list = days.get(key) ?? [];
          const inMonth = key.startsWith(month);
          const today = key === range.today;
          const extra = list.length - 3;
          return (
            <li
              key={key}
              className={`min-h-16 border-line p-1.5 md:min-h-[7.25rem] md:p-2 ${i % 7 ? "border-l" : ""} ${i >= 7 ? "border-t" : ""} ${inMonth ? "" : "bg-ink/60"}`}
            >
              <Link
                href={url(basePath, keep, "semana", key)}
                className={`grid size-7 place-items-center rounded-full text-xs font-bold tabular-nums transition-colors ${
                  today ? "bg-brand text-on-brand" : inMonth ? "text-paper hover:bg-surface-3" : "text-muted-2 hover:bg-surface-3"
                }`}
                aria-label={`${dayTitle(key, { weekday: "long", day: "numeric", month: "long" })}${list.length ? `, ${list.length} ${list.length === 1 ? "actividad" : "actividades"}` : ""}. Ver la semana`}
                aria-current={today ? "date" : undefined}
              >
                {Number(key.slice(8))}
              </Link>
              {list.length > 0 && (
                <>
                  {/* Celular: puntos de color. */}
                  <div className="mt-1 flex flex-wrap gap-1 px-1 md:hidden" aria-hidden="true">
                    {list.slice(0, 4).map((e) => (
                      <span key={e.id} className={`size-1.5 rounded-full ${KIND[e.kind].dot} ${e.state === "cancelled" ? "opacity-40" : ""}`} />
                    ))}
                  </div>
                  {/* Pantalla grande: etiquetas con hora y título. */}
                  <div className="mt-1.5 hidden gap-1 md:grid">
                    {list.slice(0, 3).map((e) => (
                      <Chip key={e.id} e={e} />
                    ))}
                    {extra > 0 && (
                      <Link href={url(basePath, keep, "semana", key)} className="px-1.5 text-[11px] font-bold text-muted hover:text-paper">
                        +{extra} más
                      </Link>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Reparte en columnas los eventos que se cruzan; los que no se cruzan con nada ocupan todo el ancho. */
function lanes(list: CalendarEvent[]) {
  type Placed = { e: CalendarEvent; s: number; end: number; lane: number; count: number };
  const placed: Placed[] = [];
  let group: Placed[] = [];
  let ends: number[] = [];
  let groupEnd = -1;
  const close = () => {
    for (const p of group) p.count = Math.max(1, ends.length);
    group = [];
    ends = [];
  };
  for (const e of list) {
    const s = minutesOfDay(e.start);
    const end = e.end && dayKey(e.end) === dayKey(e.start) ? Math.max(s + 30, minutesOfDay(e.end)) : e.end ? 24 * 60 : s + 30;
    const fresh = s >= groupEnd;
    if (fresh) close();
    let lane = ends.findIndex((x) => x <= s);
    if (lane < 0) lane = ends.length;
    ends[lane] = end;
    groupEnd = fresh ? end : Math.max(groupEnd, end);
    const p = { e, s, end, lane, count: 1 };
    group.push(p);
    placed.push(p);
  }
  close();
  return placed;
}

function WeekGrid({ range, events, nowMs }: Props) {
  const days = byDay(events);
  const keys = Array.from({ length: 7 }, (_, i) => addDays(range.from, i));
  const all = keys.flatMap((k) => days.get(k) ?? []);
  const startHour = Math.min(7, ...all.map((e) => Math.floor(minutesOfDay(e.start) / 60)));
  const endHour = Math.max(21, ...all.map((e) => Math.ceil((e.end && dayKey(e.end) === dayKey(e.start) ? minutesOfDay(e.end) : minutesOfDay(e.start) + 60) / 60)));
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const nowMin = minutesOfDay(new Date(nowMs).toISOString());

  return (
    <>
      {/* Pantalla grande: cuadrícula por horas. */}
      <div className="hidden overflow-hidden rounded-3xl border border-line bg-ink-soft md:block">
        <div className="grid grid-cols-[4rem_repeat(7,1fr)] border-b border-line">
          <div />
          {keys.map((k, i) => (
            <div key={k} className={`border-l border-line px-2 py-3 text-center ${k === range.today ? "text-brand" : ""}`}>
              <p className="text-[11px] font-bold tracking-[0.1em] uppercase">{WEEKDAYS[i]}</p>
              <p className="display mt-1 text-[1.75rem]">{Number(k.slice(8))}</p>
            </div>
          ))}
        </div>
        <div className="relative grid max-h-[70dvh] grid-cols-[4rem_repeat(7,1fr)] overflow-y-auto">
          <div>
            {hours.map((h) => (
              <div key={h} className="relative border-t border-line first:border-t-0" style={{ height: `${HOUR_REM}rem` }}>
                <span className="absolute -top-2 right-2 bg-ink-soft px-1 text-[11px] text-muted tabular-nums">{`${h}:00`}</span>
              </div>
            ))}
          </div>
          {keys.map((k) => {
            const placed = lanes(days.get(k) ?? []);
            return (
              <div key={k} className="relative border-l border-line">
                {hours.map((h) => (
                  <div key={h} className="border-t border-line first:border-t-0" style={{ height: `${HOUR_REM}rem` }} />
                ))}
                {k === range.today && nowMin >= startHour * 60 && nowMin <= endHour * 60 && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: `${((nowMin - startHour * 60) / 60) * HOUR_REM}rem` }} aria-hidden="true">
                    <span className="-ml-1 size-2 rounded-full bg-brand" />
                    <span className="h-px flex-1 bg-brand" />
                  </div>
                )}
                {placed.map(({ e, s, end, lane, count }) => {
                  const top = ((s - startHour * 60) / 60) * HOUR_REM;
                  const height = Math.max(((end - s) / 60) * HOUR_REM, 1.6);
                  const label = `${KIND[e.kind].label}: ${e.title}, ${clock(e.start)}${e.end ? `–${clock(e.end)}` : ""}${e.detail ? ` · ${e.detail}` : ""}`;
                  const cls = `absolute overflow-hidden rounded-lg p-1.5 text-[11px] leading-tight ${KIND[e.kind].chip} ${e.state ? STATE[e.state] : ""}`;
                  const style = { top: `${top}rem`, height: `${height}rem`, left: `calc(${(lane / count) * 100}% + 3px)`, width: `calc(${100 / count}% - 6px)` };
                  const body = (
                    <>
                      <span className="block truncate font-bold">{e.title}</span>
                      <span className="block truncate tabular-nums opacity-80">
                        {clock(e.start)}
                        {e.end ? `–${clock(e.end)}` : ""}
                      </span>
                      {e.detail && <span className="block truncate opacity-80">{e.detail}</span>}
                    </>
                  );
                  return e.href ? (
                    <Link key={e.id} href={e.href} className={`${cls} hover:brightness-110`} style={style} title={label} aria-label={label}>
                      {body}
                    </Link>
                  ) : (
                    <div key={e.id} className={cls} style={style} title={label}>
                      {body}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Celular: lista por día. */}
      <ol className="grid gap-3 md:hidden">
        {keys.map((k) => {
          const list = days.get(k) ?? [];
          return (
            <li key={k} className={`rounded-2xl border p-4 ${k === range.today ? "border-brand" : "border-line"}`}>
              <p className="text-sm font-bold first-letter:uppercase">
                {dayTitle(k, { weekday: "long", day: "numeric", month: "long" })}
                {k === range.today && <span className="ml-2 text-xs text-brand">Hoy</span>}
              </p>
              {list.length ? (
                <ul className="mt-3 grid gap-2">
                  {list.map((e) => {
                    const inner = (
                      <>
                        <span className={`mt-1 size-2.5 shrink-0 rounded-full ${KIND[e.kind].dot}`} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className={`block font-bold ${e.state === "cancelled" ? "line-through opacity-60" : ""}`}>{e.title}</span>
                          <span className="block text-sm text-muted">
                            {clock(e.start)}
                            {e.end ? `–${clock(e.end)}` : ""} · {KIND[e.kind].label}
                            {e.detail ? ` · ${e.detail}` : ""}
                          </span>
                        </span>
                      </>
                    );
                    return (
                      <li key={e.id}>
                        {e.href ? (
                          <Link href={e.href} className="flex items-start gap-3 rounded-xl p-1 hover:bg-surface">
                            {inner}
                          </Link>
                        ) : (
                          <div className="flex items-start gap-3 p-1">{inner}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-muted-2">Sin actividades</p>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function Schedule(props: Props) {
  const { range, basePath, keep, events, actions } = props;
  const last = addDays(range.from, 6);
  const title =
    range.view === "mes"
      ? monthTitle(range.focus)
      : range.from.slice(0, 7) === last.slice(0, 7)
        ? `${Number(range.from.slice(8))}–${Number(last.slice(8))} de ${monthTitle(range.from)}`
        : `${dayTitle(range.from, { day: "numeric", month: "short" })} – ${dayTitle(last, { day: "numeric", month: "short", year: "numeric" })}`;
  const pill = (v: "mes" | "semana", label: string) => (
    <Link
      href={url(basePath, keep, v, range.focus)}
      aria-current={range.view === v ? "true" : undefined}
      className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${range.view === v ? "bg-paper text-ink" : "text-muted hover:text-paper"}`}
    >
      {label}
    </Link>
  );
  const navBtn = "grid size-10 place-items-center rounded-full border border-line-strong transition-colors hover:border-paper";

  return (
    <section aria-label="Calendario" className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="display text-[clamp(1.75rem,4.5vw,2.75rem)] first-letter:uppercase" aria-live="polite">
          {title}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-full border border-line-strong p-1">
            {pill("mes", "Mes")}
            {pill("semana", "Semana")}
          </div>
          <div className="flex items-center gap-2">
            <Link href={url(basePath, keep, range.view, range.prev)} className={navBtn} aria-label={range.view === "mes" ? "Mes anterior" : "Semana anterior"}>
              <ChevronLeft size={18} aria-hidden="true" />
            </Link>
            <Link href={url(basePath, keep, range.view, range.today)} className="btn btn-ghost btn-sm">
              Hoy
            </Link>
            <Link href={url(basePath, keep, range.view, range.next)} className={navBtn} aria-label={range.view === "mes" ? "Mes siguiente" : "Semana siguiente"}>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </div>
          {actions}
        </div>
      </div>
      {range.view === "mes" ? <MonthGrid {...props} /> : <WeekGrid {...props} />}
      <Legend events={events} />
    </section>
  );
}

/** Lista "Lo que viene": bloques con el día grande, como una agenda. */
export function Upcoming({ events, empty, title = "Lo que viene" }: { events: CalendarEvent[]; empty: string; title?: string }) {
  return (
    <section aria-labelledby="t-upcoming">
      <h2 id="t-upcoming" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">
        {title}
      </h2>
      {events.length ? (
        <ul className="mt-4 grid gap-2.5">
          {events.map((e) => {
            const k = dayKey(e.start);
            const inner = (
              <>
                <span className={`grid w-14 shrink-0 place-items-center rounded-xl py-2 ${KIND[e.kind].chip}`}>
                  <span className="display text-[1.6rem] leading-none">{Number(k.slice(8))}</span>
                  <span className="mt-0.5 text-[10px] font-bold tracking-[0.08em] uppercase">{dayTitle(k, { month: "short" }).replace(".", "")}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{e.title}</span>
                  <span className="block text-sm text-muted first-letter:uppercase">
                    {dayTitle(k, { weekday: "long" })} · {clock(e.start)}
                  </span>
                  {e.detail && <span className="block truncate text-sm text-muted">{e.detail}</span>}
                </span>
              </>
            );
            return (
              <li key={e.id}>
                {e.href ? (
                  <Link href={e.href} className="flex items-center gap-4 rounded-2xl border border-line p-2.5 pr-4 transition-colors hover:border-line-strong">
                    {inner}
                  </Link>
                ) : (
                  <div className="flex items-center gap-4 rounded-2xl border border-line p-2.5 pr-4">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-5 text-sm text-muted">{empty}</p>
      )}
    </section>
  );
}


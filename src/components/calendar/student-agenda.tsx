"use client";

import { isExternal } from "@/lib/classroom-link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  Upload,
  User,
  Video,
} from "lucide-react";
import { addDays } from "@/lib/calendar";
import {
  TONE,
  WEEKDAY_LETTERS,
  addMonths,
  duration,
  hourLabel,
  hourRange,
  longDay,
  monthCells,
  monthYear,
  nowOf,
  weekStart,
  weekdayName,
  type AgendaAttendance,
  type AgendaCourse,
  type AgendaEvent,
  type Now,
} from "@/lib/agenda";
import { Panel } from "./agenda-parts";

const BASE = "/panel/calendario";
const COLS =
  "grid grid-cols-[4.5rem_1.25rem_minmax(0,1fr)] gap-x-3 md:grid-cols-[5.5rem_1.25rem_minmax(0,1fr)]";

export type AttendanceMark = {
  id: string;
  day: string;
  title: string;
  status: AgendaAttendance;
};
type Props = {
  courses: AgendaCourse[];
  events: AgendaEvent[];
  next: AgendaEvent | null;
  pending: AgendaEvent[];
  attendance: AttendanceMark[];
  focus: string;
  loaded: { from: string; to: string };
  nowMs: number;
};

/* ---------- Estado de cada clase o entrega, según la hora actual ---------- */

const abs = (day: string, min: number) =>
  Date.parse(`${day}T00:00:00Z`) / 60_000 + min;
const until = (e: AgendaEvent, now: Now) =>
  abs(e.day, e.start) - abs(now.day, now.min);
const isTask = (e: AgendaEvent) => e.kind === "entrega";
const ended = (e: AgendaEvent, now: Now) =>
  abs(e.day, e.start + e.mins) <= abs(now.day, now.min);
const isLive = (e: AgendaEvent, now: Now) =>
  !isTask(e) &&
  e.status === "programada" &&
  until(e, now) <= 0 &&
  !ended(e, now);
/** El botón para entrar se habilita 15 minutos antes y hasta que la clase termina. */
const canJoin = (e: AgendaEvent, now: Now) =>
  !isTask(e) &&
  e.status === "programada" &&
  !!e.link &&
  until(e, now) <= 15 &&
  !ended(e, now);
const taskLate = (e: AgendaEvent, now: Now) =>
  isTask(e) && !e.sent && ended(e, now);
const daysTo = (day: string, now: Now) =>
  Math.round((abs(day, 0) - abs(now.day, 0)) / 1440);

function countdown(e: AgendaEvent, now: Now) {
  const m = until(e, now);
  if (m <= 0) return "Ahora";
  if (m < 60) return `En ${m} min`;
  if (e.day === now.day) return `En ${duration(m - (m % 5))}`;
  const d = daysTo(e.day, now);
  return d === 1 ? "Mañana" : `En ${d} días`;
}

function dueLabel(e: AgendaEvent, now: Now) {
  if (e.sent)
    return e.grade
      ? `Entregada · nota ${e.grade}`
      : "Entregada · esperando nota";
  if (taskLate(e, now)) return "Venció sin entregar";
  const d = daysTo(e.day, now);
  return d === 0
    ? `Vence hoy, ${hourLabel(e.start)}`
    : d === 1
      ? "Vence mañana"
      : `Vence en ${d} días`;
}

const ATT: Record<
  AgendaAttendance,
  { label: string; tag: string; square: string }
> = {
  present: {
    label: "Asististe",
    tag: "bg-success/15 text-success",
    square: "bg-success text-ink",
  },
  late: {
    label: "Llegaste tarde",
    tag: "bg-paper/10 text-paper",
    square: "bg-paper text-ink",
  },
  absent: {
    label: "Faltaste",
    tag: "bg-danger/15 text-danger",
    square: "bg-danger text-paper",
  },
  excused: {
    label: "Con excusa",
    tag: "bg-surface-3 text-muted",
    square: "bg-surface-3 text-paper",
  },
};

function Tag({ e, now }: { e: AgendaEvent; now: Now }) {
  const t = "rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap";
  if (isTask(e)) {
    if (e.sent)
      return (
        <span className={`${t} bg-success/15 text-success`}>Entregada</span>
      );
    if (taskLate(e, now))
      return (
        <span className={`${t} bg-danger/15 text-danger`}>Sin entregar</span>
      );
    return (
      <span className={`${t} border border-dashed border-line-strong`}>
        Por entregar
      </span>
    );
  }
  if (e.status === "cancelada")
    return <span className={`${t} bg-surface-3 text-muted`}>Cancelada</span>;
  if (isLive(e, now))
    return <span className={`${t} bg-brand text-on-brand`}>En curso</span>;
  if (e.attendance)
    return (
      <span className={`${t} ${ATT[e.attendance].tag}`}>
        {ATT[e.attendance].label}
      </span>
    );
  if (ended(e, now))
    return <span className={`${t} bg-surface-3 text-muted`}>Terminó</span>;
  return null;
}

function JoinButton({ e, now }: { e: AgendaEvent; now: Now }) {
  if (isTask(e) || e.status !== "programada" || ended(e, now) || !e.link)
    return null;
  return canJoin(e, now) ? (
    <a
      href={e.link}
      {...(isExternal(e.link)
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {})}
      className="btn btn-primary btn-sm"
    >
      <Video size={16} aria-hidden="true" />{" "}
      {isExternal(e.link) ? "Entrar a la clase" : "Entrar al aula"}
    </a>
  ) : (
    <span
      className="btn btn-ghost btn-sm pointer-events-none opacity-60"
      aria-disabled="true"
    >
      <Video size={16} aria-hidden="true" /> Se abre 15 min antes
    </span>
  );
}

/* ---------- Detalle ---------- */

function Detail({
  e,
  course,
  now,
}: {
  e: AgendaEvent;
  course?: AgendaCourse;
  now: Now;
}) {
  const row = "flex items-start gap-3 text-sm";
  const icon = "mt-0.5 shrink-0 text-muted";
  const upcoming = !isTask(e) && e.status === "programada" && !ended(e, now);
  return (
    <div className="grid gap-5">
      <div className="pr-10">
        <p className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-[0.1em] text-muted uppercase">
          {course && (
            <span
              className={`size-2.5 rounded-full ${TONE[course.tone].bar}`}
              aria-hidden="true"
            />
          )}
          {course?.title ?? (isTask(e) ? "Tarea" : "Clase")}
          <Tag e={e} now={now} />
        </p>
        <h3
          className={`display mt-2 text-[1.9rem] leading-[0.95] break-words ${e.status === "cancelada" ? "line-through opacity-60" : ""}`}
        >
          {e.title}
        </h3>
      </div>
      <ul className="grid gap-3">
        <li className={row}>
          <CalendarCheck size={18} className={icon} aria-hidden="true" />
          <span className="first-letter:uppercase">{longDay(e.day)}</span>
        </li>
        <li className={row}>
          <Clock size={18} className={icon} aria-hidden="true" />
          <span>
            {isTask(e)
              ? `Fecha límite: ${hourLabel(e.start)}`
              : `${hourRange(e)} · ${duration(e.mins)}`}
          </span>
        </li>
        {!isTask(e) && (
          <li className={row}>
            <User size={18} className={icon} aria-hidden="true" />
            <span>
              {e.teacher ?? "Tu maestro"}
              <span className="block text-muted">
                {e.kind === "individual"
                  ? "Clase individual, solo tú y tu maestro"
                  : "Clase grupal con tu curso"}
              </span>
            </span>
          </li>
        )}
        {!isTask(e) && (e.link || e.location) && (
          <li className={row}>
            {e.link ? (
              <Video size={18} className={icon} aria-hidden="true" />
            ) : (
              <MapPin size={18} className={icon} aria-hidden="true" />
            )}
            <span className="min-w-0 break-words">
              {e.link
                ? isExternal(e.link)
                  ? "Videollamada externa"
                  : "Aula virtual de ADN Music"
                : e.location}
              {e.link && e.location && (
                <span className="block text-muted">{e.location}</span>
              )}
            </span>
          </li>
        )}
        {e.note && (
          <li className={row}>
            <FileText size={18} className={icon} aria-hidden="true" />
            <span className="min-w-0 break-words whitespace-pre-line text-muted">
              {e.note}
            </span>
          </li>
        )}
      </ul>
      {upcoming && e.link && until(e, now) > 15 && (
        <p className="rounded-2xl border border-line bg-ink-soft p-3.5 text-sm text-muted">
          {countdown(e, now)}. El botón para entrar se activa 15 minutos antes
          de empezar.
        </p>
      )}
      {upcoming && !e.link && (
        <p className="rounded-2xl border border-line bg-ink-soft p-3.5 text-sm text-muted">
          Tu maestro todavía no agregó el enlace de la videollamada.
        </p>
      )}
      {taskLate(e, now) && (
        <p className="rounded-2xl border border-danger/40 bg-danger/10 p-3.5 text-sm">
          Esta entrega ya venció. Escríbele a tu maestro si todavía puedes
          enviarla.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {isTask(e) ? (
          <Link
            href={e.href}
            className={`btn btn-sm ${e.sent ? "btn-ghost" : "btn-primary"}`}
          >
            <Upload size={15} aria-hidden="true" />{" "}
            {e.sent ? "Ver mi entrega" : "Entregar tarea"}
          </Link>
        ) : (
          <>
            <JoinButton e={e} now={now} />
            {upcoming && (
              <a
                href={`${BASE}/ics?clase=${e.ref}`}
                download
                className="btn btn-ghost btn-sm"
              >
                <CalendarPlus size={15} aria-hidden="true" /> Agregar a mi
                calendario
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Piezas de la agenda ---------- */

function MiniMonth({
  selected,
  today,
  events,
  courseOf,
  loaded,
  onPick,
}: {
  selected: string;
  today: string;
  events: AgendaEvent[];
  courseOf: (id: string | null) => AgendaCourse | undefined;
  loaded: Props["loaded"];
  onPick: (k: string) => void;
}) {
  const [month, setMonth] = useState(selected);
  const byDay = useMemo(() => {
    const m = new Map<string, AgendaEvent[]>();
    for (const e of events)
      if (e.status !== "cancelada") m.set(e.day, [...(m.get(e.day) ?? []), e]);
    return m;
  }, [events]);
  const move = (n: number) => {
    const target = addMonths(month, n);
    const grid = monthCells(target);
    if (grid[0] < loaded.from || grid[41] >= loaded.to) onPick(target);
    else setMonth(target);
  };
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-bold first-letter:uppercase">{monthYear(month)}</p>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Mes anterior"
            className="grid size-8 place-items-center rounded-full hover:bg-surface-3"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Mes siguiente"
            className="grid size-8 place-items-center rounded-full hover:bg-surface-3"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAY_LETTERS.map((d, i) => (
          <span
            key={i}
            className="pb-1 text-[11px] font-bold text-muted-2"
            aria-hidden="true"
          >
            {d}
          </span>
        ))}
        {monthCells(month).map((k) => {
          const list = byDay.get(k) ?? [];
          const tones = [
            ...new Set(
              list
                .filter((e) => !isTask(e))
                .map((e) => courseOf(e.courseId)?.tone ?? "paper"),
            ),
          ];
          const task = list.some((e) => isTask(e) && !e.sent);
          const sel = k === selected;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onPick(k)}
              aria-pressed={sel}
              aria-label={longDay(k)}
              className={`mx-auto grid h-11 w-9 content-center justify-items-center gap-1 rounded-xl text-sm tabular-nums transition-colors ${
                sel
                  ? "bg-paper font-bold text-ink"
                  : k === today
                    ? "font-bold text-brand hover:bg-surface-3"
                    : k.slice(0, 7) === month.slice(0, 7)
                      ? "hover:bg-surface-3"
                      : "text-muted-2 hover:bg-surface-3"
              }`}
            >
              {Number(k.slice(8))}
              <span className="flex h-1 gap-0.5" aria-hidden="true">
                {tones.map((t) => (
                  <span
                    key={t}
                    className={`size-1 rounded-full ${sel ? "bg-ink" : TONE[t].bar}`}
                  />
                ))}
                {task && (
                  <span
                    className={`size-1 rounded-full ring-1 ${sel ? "ring-ink" : "ring-paper"}`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Item({
  e,
  course,
  now,
  onOpen,
}: {
  e: AgendaEvent;
  course?: AgendaCourse;
  now: Now;
  onOpen: () => void;
}) {
  const tone = TONE[course?.tone ?? "paper"];
  const past = ended(e, now);
  const live = isLive(e, now);
  const cancelled = e.status === "cancelada";
  return (
    <li className={COLS}>
      <p className={`pt-4 text-right tabular-nums ${past ? "text-muted" : ""}`}>
        <span className="block text-sm font-bold">{hourLabel(e.start)}</span>
        <span className="block text-xs text-muted-2">
          {hourLabel(e.start + e.mins)}
        </span>
      </p>
      <span className="relative flex justify-center" aria-hidden="true">
        <span className="absolute inset-y-0 w-px bg-line" />
        <span
          className={`relative mt-5 size-3 rounded-full border-2 ${past || cancelled ? "border-line-strong bg-ink" : `${tone.ring} ${tone.bar}`}`}
        />
      </span>
      <div
        className={`relative my-1 flex flex-wrap items-center gap-3 rounded-2xl border bg-surface p-4 transition-colors hover:bg-surface-2 ${live ? "border-brand" : "border-line"} ${cancelled ? "opacity-50" : past ? "opacity-75" : ""}`}
      >
        <span
          className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${tone.bar}`}
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={onOpen}
          className="min-w-[min(12rem,100%)] flex-1 text-left after:absolute after:inset-0 after:content-['']"
        >
          <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {course?.title} <Tag e={e} now={now} />
          </span>
          <span
            className={`mt-1 block text-lg leading-snug font-bold break-words ${cancelled ? "line-through" : ""}`}
          >
            {e.title}
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {e.teacher ? `Con ${e.teacher} · ` : ""}
            {duration(e.mins)}
            {!past && !cancelled && ` · ${countdown(e, now).toLowerCase()}`}
          </span>
        </button>
        <span className="relative z-10">
          <JoinButton e={e} now={now} />
        </span>
      </div>
    </li>
  );
}

function AttendanceSection({ marks }: { marks: AttendanceMark[] }) {
  const ok = marks.filter(
    (m) => m.status === "present" || m.status === "late",
  ).length;
  const pct = marks.length ? Math.round((ok / marks.length) * 100) : 0;
  const last = marks.slice(-12);
  return (
    <section
      aria-labelledby="t-asistencia"
      className="border-t border-line pt-10 lg:col-start-1 lg:row-start-2"
    >
      <h2
        id="t-asistencia"
        className="display text-[clamp(1.8rem,4vw,2.6rem)] leading-none"
      >
        Tu asistencia
      </h2>
      {marks.length ? (
        <>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
            <span className="display text-[clamp(3rem,8vw,4.5rem)] leading-none text-paper tabular-nums">
              {pct}%
            </span>
            fuiste a {ok} de {marks.length}{" "}
            {marks.length === 1 ? "clase" : "clases"}
          </p>
          <ol
            className="mt-6 grid max-w-xl grid-cols-6 gap-2 md:gap-3"
            aria-label="Tus últimas clases"
          >
            {last.map((m) => (
              <li
                key={m.id}
                title={`${m.title} · ${longDay(m.day)} · ${ATT[m.status].label}`}
                aria-label={`${m.title}, ${longDay(m.day)}: ${ATT[m.status].label}`}
                className={`grid aspect-square place-items-center rounded-xl text-sm font-bold tabular-nums md:rounded-2xl md:text-base ${ATT[m.status].square}`}
              >
                {Number(m.day.slice(8))}
              </li>
            ))}
          </ol>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded bg-success"
                aria-hidden="true"
              />{" "}
              Asististe
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-paper" aria-hidden="true" />{" "}
              Tarde
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-danger" aria-hidden="true" />{" "}
              Faltaste
            </span>
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted">
          Cuando tu maestro tome la asistencia de tus clases, la verás aquí.
        </p>
      )}
      <a href={`${BASE}/ics`} download className="btn btn-ghost btn-sm mt-6">
        <CalendarPlus size={15} aria-hidden="true" /> Agregar mis clases al
        calendario
      </a>
      <p className="mt-2 text-xs text-muted-2">
        Descarga tus próximas clases y ábrelas con Google Calendar o el
        calendario de tu celular.
      </p>
    </section>
  );
}

/* ---------- Agenda del estudiante ---------- */

export function StudentAgenda({
  courses,
  events,
  next,
  pending,
  attendance,
  focus,
  loaded,
  nowMs,
}: Props) {
  const router = useRouter();
  const [navigating, startNav] = useTransition();
  const [clock, setClock] = useState(nowMs);
  const [day, setDay] = useState(focus);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const now = nowOf(clock);
  const courseOf = (id: string | null) => courses.find((c) => c.id === id);
  const all = useMemo(() => {
    const m = new Map(events.map((e) => [e.id, e]));
    for (const e of pending) if (!m.has(e.id)) m.set(e.id, e);
    if (next && !m.has(next.id)) m.set(next.id, next);
    return [...m.values()];
  }, [events, pending, next]);
  const open = openId ? all.find((e) => e.id === openId) : undefined;

  const go = (k: string) => {
    if (k >= loaded.from && k < loaded.to) {
      setDay(k);
      window.history.replaceState(null, "", `${BASE}?fecha=${k}`);
    } else startNav(() => router.push(`${BASE}?fecha=${k}`, { scroll: false }));
  };

  const dayList = events
    .filter((e) => e.day === day)
    .sort((a, b) => a.start - b.start);
  const classes = dayList.filter((e) => !isTask(e));
  const tasks = dayList.filter(isTask);
  const active = classes.filter((e) => e.status !== "cancelada");
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
  const isToday = day === now.day;
  const upNext = next && !ended(next, now) ? next : null;
  const toDo = pending.filter((e) => !e.sent);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10">
      <section
        aria-label="Agenda del día"
        aria-busy={navigating}
        className={`grid content-start gap-6 transition-opacity lg:col-start-1 lg:row-start-1 ${navigating ? "opacity-60" : ""}`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold tracking-[0.12em] text-muted uppercase">
              {isToday ? "Hoy · " : ""}
              {weekdayName(day)}
            </p>
            <h2
              className="display mt-1 text-[clamp(2.4rem,6vw,4rem)] leading-[0.9]"
              aria-live="polite"
            >
              {Number(day.slice(8))} de {longDay(day).split(" de ")[1]}
            </h2>
            <p className="mt-3 text-sm text-muted">
              {active.length
                ? `${active.length} ${active.length === 1 ? "clase" : "clases"}`
                : "Sin clases"}
              {tasks.length > 0 &&
                ` · ${tasks.length} ${tasks.length === 1 ? "entrega" : "entregas"}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => go(addDays(day, -1))}
              aria-label="Día anterior"
              className="grid size-10 place-items-center rounded-full border border-line-strong transition-colors hover:border-paper"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go(now.day)}
              className="btn btn-ghost btn-sm"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => go(addDays(day, 1))}
              aria-label="Día siguiente"
              className="grid size-10 place-items-center rounded-full border border-line-strong transition-colors hover:border-paper"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {week.map((k, i) => {
            const ev = events.filter(
              (e) => e.day === k && e.status !== "cancelada",
            );
            const sel = k === day;
            return (
              <button
                key={k}
                type="button"
                onClick={() => go(k)}
                aria-pressed={sel}
                aria-label={longDay(k)}
                className={`grid justify-items-center gap-1 rounded-2xl border px-1 py-2.5 transition-colors ${sel ? "border-paper bg-paper text-ink" : "border-line hover:border-line-strong"}`}
              >
                <span
                  className={`text-[11px] font-bold ${!sel && k === now.day ? "text-brand" : sel ? "" : "text-muted"}`}
                >
                  {WEEKDAY_LETTERS[i]}
                </span>
                <span className="display text-[1.5rem] leading-none">
                  {Number(k.slice(8))}
                </span>
                <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                  {ev
                    .slice(0, 4)
                    .map((e) =>
                      isTask(e) ? (
                        <span
                          key={e.id}
                          className={`size-1.5 rounded-full ring-1 ${sel ? "ring-ink" : "ring-paper"}`}
                        />
                      ) : (
                        <span
                          key={e.id}
                          className={`size-1.5 rounded-full ${sel ? "bg-ink" : TONE[courseOf(e.courseId)?.tone ?? "paper"].bar}`}
                        />
                      ),
                    )}
                </span>
              </button>
            );
          })}
        </div>

        {tasks.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setOpenId(t.id)}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-sm transition-colors hover:border-paper ${taskLate(t, now) ? "border-danger/50" : "border-dashed border-line-strong"}`}
          >
            <span className="min-w-0 break-words">
              <span className="font-bold">Entrega: {t.title}</span>
              <span className="text-muted">
                {" "}
                · {courseOf(t.courseId)?.title}
              </span>
            </span>
            <Tag e={t} now={now} />
          </button>
        ))}

        {classes.length ? (
          <ol className="grid">
            {classes.map((e) => (
              <Item
                key={e.id}
                e={e}
                course={courseOf(e.courseId)}
                now={now}
                onOpen={() => setOpenId(e.id)}
              />
            ))}
          </ol>
        ) : (
          <div className="grid justify-items-start gap-4 rounded-3xl border border-dashed border-line-strong p-6 md:p-8">
            <p className="display text-[2rem] leading-none">Día libre</p>
            <p className="max-w-sm text-sm text-muted">
              No tienes clases este día. Aprovecha para practicar lo de tu
              última clase.
            </p>
            {upNext && upNext.day !== day && (
              <button
                type="button"
                onClick={() => go(upNext.day)}
                className="btn btn-ghost btn-sm"
              >
                Tu próxima clase: {weekdayName(upNext.day)}{" "}
                {Number(upNext.day.slice(8))}, {hourLabel(upNext.start)}
              </button>
            )}
          </div>
        )}
      </section>

      <aside className="grid content-start gap-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        {upNext ? (
          <div className="rounded-3xl bg-brand p-5 text-on-brand">
            <p className="text-xs font-bold tracking-[0.12em] uppercase">
              {isLive(upNext, now)
                ? "Tu clase está en curso"
                : `Tu próxima clase · ${countdown(upNext, now)}`}
            </p>
            <button
              type="button"
              onClick={() => setOpenId(upNext.id)}
              className="display mt-2 block text-left text-[1.6rem] leading-[0.95] break-words"
            >
              {upNext.title}
            </button>
            <p className="mt-2 text-sm font-semibold first-letter:uppercase">
              {weekdayName(upNext.day)} {Number(upNext.day.slice(8))} ·{" "}
              {hourLabel(upNext.start)}
              {upNext.teacher ? ` · ${upNext.teacher}` : ""}
            </p>
            <div className="mt-4">
              {canJoin(upNext, now) && upNext.link ? (
                <a
                  href={upNext.link}
                  {...(isExternal(upNext.link)
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className="btn btn-sm w-full bg-ink text-paper hover:bg-ink-soft"
                >
                  <Video size={16} aria-hidden="true" />{" "}
                  {isExternal(upNext.link)
                    ? "Entrar a la clase"
                    : "Entrar al aula"}
                </a>
              ) : (
                <p className="text-xs font-semibold">
                  {upNext.link
                    ? "El botón para entrar se activa 15 minutos antes."
                    : "Tu maestro todavía no agregó el enlace."}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-line-strong p-5 text-sm text-muted">
            No tienes clases programadas. Cuando tu maestro programe una,
            aparecerá aquí.
          </div>
        )}
        <div className="rounded-3xl border border-line bg-ink-soft p-4">
          <MiniMonth
            key={day.slice(0, 7)}
            selected={day}
            today={now.day}
            events={events}
            courseOf={courseOf}
            loaded={loaded}
            onPick={go}
          />
        </div>
        {toDo.length > 0 && (
          <div className="rounded-3xl border border-line p-4">
            <p className="text-sm font-bold">Por entregar · {toDo.length}</p>
            <ul className="mt-3 grid gap-2">
              {toDo.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(e.id)}
                    className="w-full rounded-xl bg-surface px-3 py-2 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="block truncate text-sm font-bold">
                      {e.title}
                    </span>
                    <span
                      className={`block text-xs ${taskLate(e, now) ? "text-danger" : "text-muted"}`}
                    >
                      {dueLabel(e, now)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {courses.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {courses.map((c) => (
              <span
                key={c.id}
                className="flex items-center gap-2 rounded-full border border-line-strong px-2.5 py-1 text-sm font-semibold"
              >
                <span
                  className={`size-2.5 shrink-0 rounded-full ${TONE[c.tone].bar}`}
                  aria-hidden="true"
                />
                {c.title}
              </span>
            ))}
          </div>
        )}
      </aside>

      <AttendanceSection marks={attendance} />

      {open && (
        <Panel label={open.title} onClose={() => setOpenId(null)}>
          <Detail e={open} course={courseOf(open.courseId)} now={now} />
        </Panel>
      )}
    </div>
  );
}

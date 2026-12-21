"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useOptimistic,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Plus, Video } from "lucide-react";
import { toast } from "sonner";
import { addDays } from "@/lib/calendar";
import { setSessionStatus } from "@/lib/teacher-actions";
import {
  TONE,
  WEEKDAY_LETTERS,
  addMonths,
  byStart,
  duration,
  hasStarted,
  hourLabel,
  isLive,
  isOverdue,
  isPast,
  longDay,
  monthCells,
  monthYear,
  nowOf,
  weekStart,
  weekdayName,
  type AgendaCourse,
  type AgendaEvent,
  type AgendaStatus,
  type AgendaStudent,
  type Now,
} from "@/lib/agenda";
import {
  CourseFilters,
  CreateForm,
  EventDetail,
  Panel,
  StatusTag,
  whoLabel,
} from "./agenda-parts";

const DAY_FROM = 8 * 60;
const DAY_TO = 22 * 60;
const COLS =
  "grid grid-cols-[4.5rem_1.25rem_minmax(0,1fr)] gap-x-3 md:grid-cols-[5.5rem_1.25rem_minmax(0,1fr)]";
const BASE = "/docente/calendario";

type Props = {
  courses: AgendaCourse[];
  students: AgendaStudent[];
  events: AgendaEvent[];
  next: AgendaEvent | null;
  focus: string;
  /** Días que trajo el servidor: [from, to). Fuera de ahí se pide otra vez la página. */
  loaded: { from: string; to: string };
  nowMs: number;
};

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
  const cells = monthCells(month);
  const byDay = useMemo(() => {
    const m = new Map<string, AgendaEvent[]>();
    for (const e of events)
      if (e.kind !== "entrega" && e.status !== "cancelada")
        m.set(e.day, [...(m.get(e.day) ?? []), e]);
    return m;
  }, [events]);
  const move = (n: number) => {
    const target = addMonths(month, n);
    const grid = monthCells(target);
    // Si ese mes no está cargado, se abre su primer día (el servidor trae sus clases).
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
        {cells.map((k) => {
          const list = byDay.get(k) ?? [];
          const tones = [
            ...new Set(list.map((e) => courseOf(e.courseId)?.tone ?? "paper")),
          ];
          const sel = k === selected;
          const inMonth = k.slice(0, 7) === month.slice(0, 7);
          return (
            <button
              key={k}
              type="button"
              onClick={() => onPick(k)}
              aria-pressed={sel}
              aria-label={`${longDay(k)}${list.length ? `, ${list.length} ${list.length === 1 ? "clase" : "clases"}` : ""}`}
              className={`mx-auto grid h-11 w-9 content-center justify-items-center gap-1 rounded-xl text-sm tabular-nums transition-colors ${
                sel
                  ? "bg-paper font-bold text-ink"
                  : k === today
                    ? "font-bold text-brand hover:bg-surface-3"
                    : inMonth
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
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Gap({
  from,
  to,
  onCreate,
}: {
  from: number;
  to: number;
  onCreate: (start: number) => void;
}) {
  if (to - from < 60) return null;
  return (
    <li className={COLS}>
      <span />
      <span className="mx-auto w-px bg-line" aria-hidden="true" />
      <button
        type="button"
        onClick={() => onCreate(from)}
        className="group my-1 flex flex-wrap items-center justify-between gap-x-3 rounded-2xl border border-dashed border-line px-4 py-3 text-left text-sm text-muted transition-colors hover:border-line-strong hover:text-paper"
      >
        <span>
          Libre · {duration(to - from)}{" "}
          <span className="text-muted-2">
            ({hourLabel(from)} – {hourLabel(to)})
          </span>
        </span>
        <span className="flex items-center gap-1 font-bold md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-visible:opacity-100">
          <Plus size={15} aria-hidden="true" /> Programar
        </span>
      </button>
    </li>
  );
}

function NowLine({ now }: { now: Now }) {
  return (
    <li
      className={`${COLS} items-center`}
      aria-label={`Ahora, ${hourLabel(now.min)}`}
    >
      <span className="text-right text-xs font-bold text-brand tabular-nums">
        {hourLabel(now.min)}
      </span>
      <span
        className="mx-auto size-3 rounded-full bg-brand shadow-[0_0_0_4px_rgb(255_90_0/0.2)]"
        aria-hidden="true"
      />
      <span className="h-0.5 bg-brand" aria-hidden="true" />
    </li>
  );
}

function Item({
  e,
  course,
  now,
  onOpen,
  onStatus,
}: {
  e: AgendaEvent;
  course?: AgendaCourse;
  now: Now;
  onOpen: () => void;
  onStatus: (e: AgendaEvent, s: AgendaStatus) => void;
}) {
  const tone = TONE[course?.tone ?? "paper"];
  const past = isPast(e, now);
  const overdue = isOverdue(e, now);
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
        className={`relative my-1 flex flex-wrap items-center gap-3 rounded-2xl border bg-surface p-4 transition-colors hover:bg-surface-2 ${overdue || live ? "border-brand" : "border-line"} ${cancelled ? "opacity-50" : past ? "opacity-75" : ""}`}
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
            {course?.title} <StatusTag e={e} now={now} />
          </span>
          <span
            className={`mt-1 block text-lg leading-snug font-bold break-words ${cancelled ? "line-through" : ""}`}
          >
            {e.title}
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {whoLabel(e, course)} · {duration(e.mins)}
          </span>
        </button>
        {overdue ? (
          <button
            type="button"
            onClick={() => onStatus(e, "dada")}
            className="btn btn-primary btn-sm relative z-10"
          >
            <Check size={15} aria-hidden="true" /> Marcar como dada
          </button>
        ) : (live || !hasStarted(e, now)) &&
          !cancelled &&
          e.status === "programada" &&
          e.link ? (
          <a
            href={e.link}
            target="_blank"
            rel="noopener noreferrer"
            className={`btn btn-sm relative z-10 ${live ? "btn-primary" : "btn-ghost"}`}
          >
            <Video size={15} aria-hidden="true" /> Entrar
          </a>
        ) : null}
      </div>
    </li>
  );
}

/** Agenda del maestro: un día a la vez, con su semana, el mes y las clases por marcar. */
export function Agenda({
  courses,
  students,
  events,
  next,
  focus,
  loaded,
  nowMs,
}: Props) {
  const router = useRouter();
  const [navigating, startNav] = useTransition();
  const [, startAction] = useTransition();
  const [clock, setClock] = useState(nowMs);
  const [day, setDay] = useState(focus);
  const [hidden, setHidden] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ day: string; start: number } | null>(
    null,
  );
  const [list, setOptimistic] = useOptimistic(
    events,
    (all, p: { id: string; status: AgendaStatus }) =>
      all.map((e) => (e.id === p.id ? { ...e, status: p.status } : e)),
  );

  // La hora avanza sola: la línea de "ahora" y los estados se actualizan cada minuto.
  useEffect(() => {
    const t = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const now = nowOf(clock);
  const courseOf = (id: string | null) => courses.find((c) => c.id === id);
  const visible = list.filter(
    (e) => !e.courseId || !hidden.includes(e.courseId),
  );
  const open = openId ? list.find((e) => e.id === openId) : undefined;

  const go = (k: string) => {
    if (k >= loaded.from && k < loaded.to) {
      setDay(k);
      window.history.replaceState(null, "", `${BASE}?fecha=${k}`);
    } else startNav(() => router.push(`${BASE}?fecha=${k}`, { scroll: false }));
  };

  const onStatus = (e: AgendaEvent, status: AgendaStatus) => {
    if (
      status === "cancelada" &&
      !window.confirm(
        "¿Cancelar esta clase? Tus estudiantes verán que fue cancelada.",
      )
    )
      return;
    setOpenId(null);
    startAction(async () => {
      setOptimistic({ id: e.id, status });
      const fd = new FormData();
      fd.set("id", e.ref);
      fd.set("status", status === "dada" ? "completed" : "cancelled");
      const r = await setSessionStatus(null, fd);
      if (r?.ok) toast.success(r.message ?? "Listo.");
      else toast.error(r?.message ?? "No pudimos cambiar la clase.");
    });
  };

  const dayList = visible.filter((e) => e.day === day).sort(byStart);
  const classes = dayList.filter((e) => e.kind !== "entrega");
  const tasks = dayList.filter((e) => e.kind === "entrega");
  const active = classes.filter((e) => e.status !== "cancelada");
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
  const unmarked = visible.filter((e) => isOverdue(e, now)).sort(byStart);
  const isToday = day === now.day;
  const canPlan = day >= now.day;
  const nextFree = Math.ceil((now.min + 15) / 30) * 30;
  const defaultStart = (k: string) =>
    k === now.day && nextFree < DAY_TO ? Math.max(nextFree, DAY_FROM) : 18 * 60;
  const plan = (k: string, start?: number) =>
    setDraft({ day: k, start: start ?? defaultStart(k) });
  const upcoming =
    next && list.find((e) => e.id === next.id)?.status !== "cancelada"
      ? next
      : null;

  // Agenda: clases, huecos libres de 1 h o más y la línea de "ahora".
  const rows: ReactNode[] = [];
  let cursor = isToday ? Math.max(DAY_FROM, nextFree) : DAY_FROM;
  let nowShown = !isToday;
  for (const e of active.length ? classes : []) {
    if (!nowShown && e.start >= now.min) {
      rows.push(<NowLine key="now" now={now} />);
      nowShown = true;
    }
    if (canPlan && e.status !== "cancelada")
      rows.push(
        <Gap
          key={`g-${e.id}`}
          from={cursor}
          to={e.start}
          onCreate={(s) => plan(day, s)}
        />,
      );
    rows.push(
      <Item
        key={e.id}
        e={e}
        course={courseOf(e.courseId)}
        now={now}
        onOpen={() => setOpenId(e.id)}
        onStatus={onStatus}
      />,
    );
    if (e.status !== "cancelada") cursor = Math.max(cursor, e.start + e.mins);
  }
  if (active.length && !nowShown) rows.push(<NowLine key="now" now={now} />);
  if (active.length && canPlan)
    rows.push(
      <Gap
        key="g-end"
        from={cursor}
        to={DAY_TO}
        onCreate={(s) => plan(day, s)}
      />,
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10">
      <section
        aria-label="Agenda del día"
        aria-busy={navigating}
        className={`grid content-start gap-6 transition-opacity ${navigating ? "opacity-60" : ""}`}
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
                ? `${active.length} ${active.length === 1 ? "clase" : "clases"} · ${duration(active.reduce((s, e) => s + e.mins, 0))}`
                : "Sin clases"}
              {tasks.length > 0 &&
                ` · ${tasks.length} ${tasks.length === 1 ? "entrega vence" : "entregas vencen"}`}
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

        {/* Semana: cada día con un punto por clase */}
        <div className="grid grid-cols-7 gap-1.5">
          {week.map((k, i) => {
            const ev = visible.filter(
              (e) =>
                e.day === k && e.kind !== "entrega" && e.status !== "cancelada",
            );
            const sel = k === day;
            return (
              <button
                key={k}
                type="button"
                onClick={() => go(k)}
                aria-pressed={sel}
                aria-label={`${longDay(k)}, ${ev.length} ${ev.length === 1 ? "clase" : "clases"}`}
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
                  {ev.slice(0, 3).map((e) => (
                    <span
                      key={e.id}
                      className={`size-1.5 rounded-full ${sel ? "bg-ink" : TONE[courseOf(e.courseId)?.tone ?? "paper"].bar}`}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        {tasks.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-line-strong px-4 py-3 text-sm transition-colors hover:border-paper"
          >
            <span className="min-w-0 break-words">
              <span className="font-bold">Entrega: {t.title}</span>
              <span className="text-muted">
                {" "}
                · {courseOf(t.courseId)?.title}
              </span>
            </span>
            <span className="text-muted">
              Vence a las {hourLabel(t.start)} · Ver entregas
            </span>
          </Link>
        ))}

        {active.length ? (
          <ol className="grid">
            {rows.map((r, i) => (
              <Fragment key={i}>{r}</Fragment>
            ))}
          </ol>
        ) : (
          <div className="grid justify-items-start gap-4 rounded-3xl border border-dashed border-line-strong p-6 md:p-8">
            <p className="display text-[2rem] leading-none">Día libre</p>
            <p className="max-w-sm text-sm text-muted">
              {classes.length
                ? "Las clases de este día están canceladas."
                : "No tienes clases este día."}
              {canPlan
                ? " Si quieres, programa una y tus estudiantes la verán en su panel."
                : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {canPlan && (
                <button
                  type="button"
                  onClick={() => plan(day)}
                  className="btn btn-primary btn-sm"
                >
                  <Plus size={16} aria-hidden="true" /> Programar clase
                </button>
              )}
              {upcoming && upcoming.day !== day && (
                <button
                  type="button"
                  onClick={() => go(upcoming.day)}
                  className="btn btn-ghost btn-sm"
                >
                  Tu próxima clase: {weekdayName(upcoming.day)}{" "}
                  {Number(upcoming.day.slice(8))}, {hourLabel(upcoming.start)}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <aside className="grid content-start gap-6 lg:sticky lg:top-6">
        <button
          type="button"
          onClick={() => plan(canPlan ? day : now.day)}
          className="btn btn-primary w-full"
        >
          <Plus size={18} aria-hidden="true" /> Programar clase
        </button>
        <div className="rounded-3xl border border-line bg-ink-soft p-4">
          <MiniMonth
            key={day.slice(0, 7)}
            selected={day}
            today={now.day}
            events={visible}
            courseOf={courseOf}
            loaded={loaded}
            onPick={go}
          />
        </div>
        {unmarked.length > 0 && (
          <div className="rounded-3xl border border-brand/50 bg-brand-soft p-4">
            <p className="text-sm font-bold">
              {unmarked.length}{" "}
              {unmarked.length === 1 ? "clase sin marcar" : "clases sin marcar"}
            </p>
            <p className="mt-1 text-xs text-muted">
              Márcalas como dadas y toma la asistencia para reportar la
              evidencia y poder cobrarlas.
            </p>
            <ul className="mt-3 grid gap-2">
              {unmarked.map((e) => (
                <li
                  key={e.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-ink/60 py-2 pr-2 pl-3"
                >
                  <button
                    type="button"
                    onClick={() => go(e.day)}
                    className="min-w-0 text-left text-sm"
                  >
                    <span className="block truncate font-bold">{e.title}</span>
                    <span className="block text-xs text-muted first-letter:uppercase">
                      {weekdayName(e.day)} {Number(e.day.slice(8))} ·{" "}
                      {hourLabel(e.start)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStatus(e, "dada")}
                    aria-label={`Marcar ${e.title} como dada`}
                    className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-on-brand transition-colors hover:bg-brand-hover"
                  >
                    <Check size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {courses.length > 1 && (
          <div>
            <p className="mb-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">
              Tus cursos
            </p>
            <CourseFilters
              courses={courses}
              hidden={hidden}
              onToggle={(id) =>
                setHidden((h) =>
                  h.includes(id) ? h.filter((x) => x !== id) : [...h, id],
                )
              }
            />
          </div>
        )}
      </aside>

      {open && (
        <Panel label={open.title} onClose={() => setOpenId(null)}>
          <EventDetail
            e={open}
            course={courseOf(open.courseId)}
            now={now}
            onStatus={onStatus}
          />
        </Panel>
      )}
      {draft && (
        <Panel label="Programar clase" onClose={() => setDraft(null)}>
          <CreateForm
            day={draft.day}
            start={draft.start}
            today={now.day}
            courses={courses}
            students={students}
            onDone={(k) => {
              setDraft(null);
              go(k);
            }}
          />
        </Panel>
      )}
    </div>
  );
}

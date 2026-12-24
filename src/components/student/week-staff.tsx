"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Upload, Video } from "lucide-react";
import { hourLabel } from "@/lib/agenda";
import { dayKey, dayTitle } from "@/lib/calendar";
import { isExternal } from "@/lib/classroom-link";

export type WeekItem = {
  id: string;
  kind: "clase" | "tarea";
  /** Día en hora de Colombia, "AAAA-MM-DD". */
  day: string;
  /** Minutos desde la medianoche, hora de Colombia. */
  min: number;
  /** Instantes en milisegundos. En las tareas, `endsAt` es la hora de entrega. */
  startsAt: number;
  endsAt: number;
  title: string;
  detail: string;
  /** Clase: a dónde se entra. Tarea: su página. */
  href: string;
  done?: boolean;
};

/** Alto del pentagrama: la línea de abajo son las 8 a. m. y la de arriba las 10 p. m. */
const TOP = 56;
const GAP = 20;
const BOTTOM = TOP + GAP * 4;
/** Notas que caben en un día; si hay más, se avisa con «+2» y abajo salen todas. */
const MAX_NOTES = 4;
/** El aula se abre 15 minutos antes. */
const OPENS_BEFORE = 15 * 60_000;

const yOf = (min: number) => {
  const h = Math.min(24, Math.max(6, min / 60));
  return BOTTOM - ((h - 8) / 14) * (BOTTOM - TOP);
};
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ended = (i: WeekItem, now: number) => Boolean(i.done) || i.endsAt <= now;
const canEnter = (i: WeekItem, now: number) =>
  i.kind === "clase" && !ended(i, now) && i.startsAt - OPENS_BEFORE <= now;

/** Nota musical: llena si es clase, hueca si es tarea. Como en una partitura, la plica baja si la nota está arriba. */
function Note({
  item,
  x,
  small,
  now,
}: {
  item: WeekItem;
  x: number;
  small: boolean;
  now: number;
}) {
  const y = yOf(item.min);
  const down = y < TOP + GAP * 2;
  const clase = item.kind === "clase";
  const color = canEnter(item, now) ? "#ff5a00" : "#070707";
  return (
    <svg
      aria-hidden="true"
      width="30"
      height="60"
      viewBox="0 0 30 60"
      className={`pointer-events-none absolute -translate-x-1/2 overflow-visible ${clase && ended(item, now) ? "opacity-35" : ""}`}
      style={{ left: `${x}%`, top: down ? y - 10 : y - 50 }}
    >
      <g
        transform={`translate(15 ${down ? 10 : 50}) scale(${small ? 0.74 : 1})`}
      >
        <line
          x1={down ? -8 : 8}
          x2={down ? -8 : 8}
          y1={0}
          y2={down ? 42 : -42}
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <ellipse
          rx={clase ? 9.5 : 8.2}
          ry={clase ? 7 : 5.6}
          transform="rotate(-22)"
          fill={clase ? color : "#f7f4ee"}
          stroke={color}
          strokeWidth={clase ? 0 : 2.8}
        />
      </g>
    </svg>
  );
}

function ItemAction({ item, now }: { item: WeekItem; now: number }) {
  if (item.kind === "tarea")
    return (
      <Link
        href={item.href}
        className="btn btn-sm border-ink/40 hover:bg-ink hover:text-paper"
      >
        <Upload size={16} aria-hidden="true" /> Entregar
      </Link>
    );
  if (canEnter(item, now)) {
    const cls = "btn btn-sm bg-brand text-on-brand hover:bg-brand-hover";
    return isExternal(item.href) ? (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        className={cls}
      >
        <Video size={16} aria-hidden="true" /> Entrar a la clase
      </a>
    ) : (
      <Link href={item.href} className={cls}>
        <Video size={16} aria-hidden="true" /> Entrar al aula
      </Link>
    );
  }
  return (
    <span className="text-sm font-semibold text-ink/75">
      {ended(item, now) ? "Ya terminó" : "Se abre 15 min antes"}
    </span>
  );
}

/** Los próximos 7 días leídos como una partitura: se toca un día y abajo sale lo que hay. */
export function WeekStaff({
  heading,
  days,
  items,
  later,
  nowMs,
}: {
  heading: string;
  /** Siete días seguidos; el primero es hoy. */
  days: string[];
  items: WeekItem[];
  /** Primera clase después de estos 7 días, si la hay. */
  later: string | null;
  nowMs: number;
}) {
  const router = useRouter();
  const [now, setNow] = useState(nowMs);
  const [picked, setPicked] = useState(days[0]);
  const today = days[0];
  const day = days.includes(picked) ? picked : today;

  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setNow(t);
      // Pasó la medianoche con la página abierta: hay que traer los días nuevos.
      if (dayKey(t) !== today) router.refresh();
    };
    const onShow = () => {
      if (document.visibilityState === "visible") tick();
    };
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [router, today]);

  const classes = items.filter(
    (i) => i.kind === "clase" && !ended(i, now),
  ).length;
  const tasks = items.filter((i) => i.kind === "tarea").length;
  const totals = [
    classes ? plural(classes, "clase", "clases") : "",
    tasks ? plural(tasks, "tarea", "tareas") : "",
  ].filter(Boolean);
  const ofDay = items.filter((i) => i.day === day);
  const following = items.find((i) => i.day > day);
  const nameOf = (d: string) =>
    d === today
      ? "Hoy"
      : capital(dayTitle(d, { weekday: "long", day: "numeric" })).replace(
          ",",
          "",
        );

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h1 className="display min-w-0 text-[clamp(2.3rem,6vw,4rem)] break-words">
          {heading}
        </h1>
        <p className="text-lg text-muted">
          {totals.length ? (
            <>
              En los próximos 7 días tienes{" "}
              <strong className="whitespace-nowrap text-paper">{totals[0]}</strong>
              {totals[1] && (
                <>
                  {" "}
                  y{" "}
                  <strong className="whitespace-nowrap text-paper">
                    {totals[1]}
                  </strong>
                </>
              )}
              .
            </>
          ) : (
            "Nada programado en los próximos 7 días."
          )}
        </p>
      </header>

      <section
        aria-label="Tus próximos 7 días"
        className="mt-8 overflow-hidden rounded-[32px] bg-paper text-ink"
      >
        <div className="relative px-2 pt-5 md:px-6 md:pt-7">
          <div className="relative grid grid-cols-7">
            {[0, 1, 2, 3, 4].map((l) => (
              <span
                key={l}
                aria-hidden="true"
                className="absolute inset-x-0 z-10 h-px bg-ink/45"
                style={{ top: 64 + TOP + l * GAP }}
              />
            ))}
            {days.map((d, i) => {
              const list = items.filter((w) => w.day === d);
              const c = list.filter((w) => w.kind === "clase").length;
              const t = list.length - c;
              const label =
                [
                  c ? plural(c, "clase", "clases") : "",
                  t ? plural(t, "tarea", "tareas") : "",
                ]
                  .filter(Boolean)
                  .join(" y ") || "libre";
              const notes = list.slice(0, MAX_NOTES);
              const rest = list.length - notes.length;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPicked(d)}
                  aria-pressed={day === d}
                  aria-label={`${nameOf(d)}: ${label}`}
                  className="group relative flex h-[17rem] flex-col rounded-t-2xl transition-colors hover:bg-ink/5 focus-visible:outline-ink aria-pressed:bg-ink/[0.07]"
                >
                  <span className="flex h-16 w-full shrink-0 flex-col items-center justify-center">
                    <span className="text-xs font-semibold text-ink/70">
                      {i === 0
                        ? "Hoy"
                        : capital(
                            dayTitle(d, { weekday: "short" }).replace(".", ""),
                          )}
                    </span>
                    <span className="display mt-1 text-xl tabular-nums">
                      {Number(d.slice(8))}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute right-0 z-10 bg-ink"
                    style={{
                      top: 64 + TOP,
                      height: GAP * 4 + 1,
                      width: i === 6 ? 6 : 1.5,
                    }}
                  />
                  <span className="absolute inset-x-0 top-16 z-20 block h-[13rem]">
                    {notes.map((it, k) => (
                      <Note
                        key={it.id}
                        item={it}
                        now={now}
                        small={notes.length > 2}
                        x={
                          notes.length === 2
                            ? k
                              ? 72
                              : 28
                            : ((k + 1) / (notes.length + 1)) * 100
                        }
                      />
                    ))}
                    {rest > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-3 text-center text-xs font-bold"
                      >
                        +{rest}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div
          className="border-t border-ink/15 bg-ink/[0.07] p-5 md:p-8"
          aria-live="polite"
        >
          <h2 className="display text-[1.6rem]">{nameOf(day)}</h2>
          {ofDay.length ? (
            <ul className="mt-4 grid gap-x-10 md:grid-cols-2">
              {ofDay.map((it) => (
                <li
                  key={it.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-ink/20 py-4"
                >
                  <span className="min-w-0 flex-1 basis-52">
                    <span className="block text-lg leading-tight font-extrabold break-words">
                      {it.title}
                    </span>
                    <span className="mt-1 block text-sm text-ink/75">
                      {it.kind === "tarea"
                        ? `${it.endsAt <= now ? "Venció a las" : "Hasta las"} ${hourLabel(it.min)}`
                        : hourLabel(it.min)}
                      , {it.detail}
                    </span>
                  </span>
                  <ItemAction item={it} now={now} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-ink/75">
              {day === today
                ? "Hoy no tienes clases ni tareas."
                : "Día libre."}{" "}
              {following ? (
                <>
                  Lo siguiente es{" "}
                  <strong className="font-bold text-ink">
                    {following.title}
                  </strong>
                  , {nameOf(following.day).toLowerCase()}.
                </>
              ) : later ? (
                <>
                  Tu próxima clase:{" "}
                  <strong className="font-bold text-ink">{later}</strong>
                </>
              ) : (
                "Cuando tu maestro programe algo, aparecerá aquí."
              )}
            </p>
          )}
        </div>
        <p className="flex flex-wrap gap-x-6 gap-y-1 px-5 py-4 text-xs text-ink/75 md:px-8">
          <span className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className="h-2.5 w-3.5 -rotate-[22deg] rounded-[50%] bg-ink"
            />{" "}
            Clase
          </span>
          <span className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className="h-2.5 w-3.5 -rotate-[22deg] rounded-[50%] border-2 border-ink"
            />{" "}
            Tarea
          </span>
          <span>Mientras más arriba, más tarde es.</span>
        </p>
      </section>
    </>
  );
}

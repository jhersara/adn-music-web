"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  Award,
  Check,
  ClipboardCheck,
  Dumbbell,
  FileText,
  Headphones,
  Lock,
  Play,
  Radio,
  RefreshCw,
  SquarePlay,
} from "lucide-react";

export type MyRow = {
  id: string;
  /** Número de la lección en el curso; los cuestionarios no llevan. */
  n: number | null;
  title: string;
  type: string;
  label: string;
  /** Minutos de la lección o mejor nota del cuestionario. */
  extra: string | null;
  state: "done" | "next" | "open" | "locked";
  href: string | null;
};
export type MyModule = {
  id: string;
  title: string;
  /** Por qué está cerrado, o null si está abierto. */
  lock: string | null;
  rows: MyRow[];
};
export type MyCourse = {
  id: string;
  title: string;
  photo: string;
  teacher: string | null;
  status: "active" | "paused" | "completed";
  done: number;
  total: number;
  pct: number;
  nextClass: string | null;
  certificateId: string | null;
  /** Lo que falta para poder seguir, en palabras. */
  waiting: string | null;
  next: { n: number | null; href: string } | null;
  modules: MyModule[];
  /** Mensaje cuando no hay lecciones para mostrar. */
  note: string | null;
  /** Si el aula se puede abrir. */
  classroom: boolean;
};

const ICON: Record<string, typeof FileText> = {
  video: SquarePlay,
  audio: Headphones,
  pdf: FileText,
  text: FileText,
  live: Radio,
  exercise: Dumbbell,
  quiz: ClipboardCheck,
};

const gray = (c: MyCourse) => (c.status === "paused" ? "grayscale" : "");
const caption = (c: MyCourse) =>
  c.status === "paused"
    ? "En pausa"
    : c.status === "completed"
      ? "Terminado"
      : !c.total
        ? "En preparación"
        : c.pct
          ? `${c.pct}\u00a0% hecho`
          : "Sin empezar";

/** El disco: lo que ya «sonó» se ve naranja, de afuera hacia adentro, como avanza la aguja. */
function Vinyl({ course: c }: { course: MyCourse }) {
  // Los surcos van del borde (99 %) hasta la etiqueta (38 %).
  const inner = c.pct ? 99 - (c.pct / 100) * 61 : 99.5;
  const color =
    c.status === "paused" ? "var(--color-muted-2)" : "var(--color-brand)";
  return (
    <span
      aria-hidden="true"
      className="absolute inset-[3%] rounded-full shadow-[0_18px_40px_-12px_rgb(0_0_0/0.8)]"
      style={{
        background: [
          "repeating-radial-gradient(circle closest-side, transparent 0 2.6%, rgb(7 7 7 / 0.42) 2.9% 3.5%, transparent 3.8%)",
          "conic-gradient(from 40deg, rgb(255 255 255 / 0.16), transparent 12% 46%, rgb(255 255 255 / 0.13) 54%, transparent 64%)",
          `radial-gradient(circle closest-side, var(--color-surface-3) ${inner}%, ${color} ${inner}% 99%, transparent 99.5%)`,
        ].join(", "),
      }}
    >
      <span className="absolute inset-[31%] grid place-items-center rounded-full bg-paper">
        <span className="size-[14%] rounded-full bg-ink" />
      </span>
    </span>
  );
}

function Covers({
  courses,
  selected,
}: {
  courses: MyCourse[];
  selected: string;
}) {
  const row = useRef<HTMLUListElement>(null);
  // En celular la fila se desliza: al volver de un curso, su carátula queda a la vista.
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !on) return;
    const a = el.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    if (b.left < a.left || b.right > a.right)
      el.scrollLeft += b.left - a.left - 16;
  }, []);
  return (
    <ul
      ref={row}
      aria-label="Elige un curso"
      className="-mx-4 mt-7 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pt-2 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:gap-y-7 md:overflow-visible md:px-1"
    >
      {courses.map((c) => {
        const on = c.id === selected;
        return (
          <li key={c.id} className="w-36 shrink-0 snap-start md:w-auto">
            <button
              type="button"
              aria-pressed={on}
              onClick={() =>
                window.history.replaceState(null, "", `?curso=${c.id}`)
              }
              className="group block w-full rounded-xl text-left"
            >
              <span
                className={`relative block aspect-square overflow-hidden rounded-xl bg-surface-2 transition-shadow duration-300 ${on ? "shadow-[0_0_0_3px_var(--color-ink),0_0_0_6px_var(--color-brand)]" : ""}`}
              >
                <Image
                  src={c.photo}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 260px, 144px"
                  className={`object-cover transition-transform duration-500 ease-out-expo group-hover:scale-105 ${gray(c)}`}
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-1.5 bg-ink/60"
                >
                  <span
                    className={`block h-full ${c.status === "paused" ? "bg-muted" : "bg-brand"}`}
                    style={{ width: `${c.pct}%` }}
                  />
                </span>
              </span>
              <span className="mt-3.5 line-clamp-3 leading-tight font-bold break-words">
                {c.title}
              </span>
              <span className="mt-1 block text-sm text-muted">
                {caption(c)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Actions({ course: c }: { course: MyCourse }) {
  const enter = `/panel/cursos/${c.id}`;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      {c.certificateId && (
        <Link
          href={`/panel/certificados/${c.certificateId}`}
          className="btn btn-primary"
        >
          <Award size={18} aria-hidden="true" /> Ver certificado
        </Link>
      )}
      {c.status === "paused" ? (
        <Link href="/panel/suscripcion" className="btn btn-primary">
          <RefreshCw size={17} aria-hidden="true" /> Reactivar
        </Link>
      ) : c.next ? (
        <Link href={c.next.href} className="btn btn-primary">
          <Play size={17} fill="currentColor" aria-hidden="true" />{" "}
          {c.next.n === null
            ? "Hacer el cuestionario"
            : c.done
              ? `Seguir con la ${c.next.n}`
              : "Empezar"}
        </Link>
      ) : (
        c.classroom && (
          <Link href={enter} className="btn btn-ghost">
            {c.status === "completed" ? "Repasar" : "Entrar al aula"}
          </Link>
        )
      )}
    </div>
  );
}

function Row({ row: r }: { row: MyRow }) {
  const Icon = ICON[r.type] ?? FileText;
  const body = (
    <>
      <span className="grid w-6 shrink-0 place-items-center text-sm font-bold tabular-nums">
        {r.state === "done" ? (
          <Check
            size={18}
            aria-label={r.n === null ? "Aprobado" : "Hecha"}
            className="text-success"
          />
        ) : r.state === "next" ? (
          <Play size={17} fill="currentColor" aria-label="Sigue esta" />
        ) : (
          r.n
        )}
      </span>
      <span className="min-w-0 flex-1 leading-snug font-semibold break-words">
        {r.title}
      </span>
      <span className="flex shrink-0 items-center gap-2 text-sm">
        <Icon
          size={16}
          aria-label={r.type === "quiz" ? undefined : r.label}
          aria-hidden={r.type === "quiz" ? true : undefined}
        />
        <span className="w-12 text-right tabular-nums">{r.extra}</span>
      </span>
    </>
  );
  return (
    <li className="border-b border-line">
      {r.href ? (
        <Link
          href={r.href}
          className={`flex items-center gap-4 px-3 py-3.5 transition-colors ${r.state === "next" ? "my-1 rounded-xl bg-brand text-on-brand hover:bg-brand-hover" : "hover:bg-surface-2"}`}
        >
          {body}
        </Link>
      ) : (
        <p className="flex items-center gap-4 px-3 py-3.5 text-muted">
          {body}
        </p>
      )}
    </li>
  );
}

/** Mis cursos como una colección de discos: se elige una carátula y salen sus lecciones, como canciones. */
export function MyCoursesView({ courses }: { courses: MyCourse[] }) {
  // El curso elegido vive en la dirección: al volver del aula sigue ahí.
  const wanted = useSearchParams().get("curso");
  const c = courses.find((x) => x.id === wanted) ?? courses[0];
  const info = (
    <div>
      <h2
        className={`display break-words ${c.title.length > 40 ? "text-[clamp(1.5rem,2.6vw,2rem)]" : "text-[clamp(1.9rem,4vw,2.9rem)]"}`}
      >
        {c.title}
      </h2>
      <p className="mt-3 text-muted">
        {c.teacher && <>Con {c.teacher}. </>}
        {c.total > 0 && (
          <>
            {c.done} de {c.total}{" "}
            {c.total === 1 ? "lección hecha" : "lecciones hechas"}.{" "}
          </>
        )}
        {c.nextClass && (
          <>
            Próxima clase:{" "}
            <Link
              href="/panel/calendario"
              className="font-semibold text-paper underline-offset-4 hover:underline"
            >
              {c.nextClass}
            </Link>
          </>
        )}
      </p>
      {(c.waiting || c.note) && (
        <p className="mt-4 max-w-[52ch] font-semibold">{c.waiting ?? c.note}</p>
      )}
      <Actions course={c} />
    </div>
  );
  return (
    <>
      {courses.length > 1 && <Covers courses={courses} selected={c.id} />}
      <section
        aria-label={c.title}
        className="mt-10 grid grid-cols-1 gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
      >
        <div className="xl:sticky xl:top-8 xl:self-start">
          <div key={c.id} className="relative aspect-[1.42] w-full max-w-xl">
            <span className="absolute inset-y-0 right-0 block aspect-square motion-safe:animate-record">
              <Vinyl course={c} />
            </span>
            <span className="absolute inset-y-0 left-0 block aspect-square overflow-hidden rounded-xl bg-surface-2 shadow-[14px_0_30px_-10px_rgb(0_0_0/0.75)]">
              <Image
                src={c.photo}
                alt=""
                fill
                priority
                sizes="(min-width: 640px) 410px, 70vw"
                className={`object-cover ${gray(c)}`}
              />
            </span>
          </div>
          {c.modules.length > 0 && <div className="mt-8">{info}</div>}
        </div>

        {c.modules.length > 0 ? (
          <ol className="grid grid-cols-1 content-start gap-8">
            {c.modules.map((m, i) => (
              <li key={m.id}>
                <h3 className="flex items-start gap-2.5 text-lg leading-snug font-extrabold">
                  {m.lock && (
                    <Lock
                      size={16}
                      aria-label="Cerrado"
                      className="mt-1 shrink-0 text-muted"
                    />
                  )}
                  <span className="min-w-0 break-words">
                    {i + 1}. {m.title}
                  </span>
                </h3>
                {m.lock && <p className="mt-1 text-sm text-muted">{m.lock}</p>}
                <ol className="mt-3 border-t border-line">
                  {m.rows.map((r) => (
                    <Row key={r.id} row={r} />
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        ) : (
          <div className="xl:self-center">{info}</div>
        )}
      </section>
    </>
  );
}

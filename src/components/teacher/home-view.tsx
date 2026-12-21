import { isExternal } from "@/lib/classroom-link";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  BookPlus,
  CalendarDays,
  CalendarPlus,
  CircleCheck,
  ClipboardCheck,
  FolderUp,
  Users,
  Video,
  WalletCards,
} from "lucide-react";
import { ArrowDot, tiltCard } from "@/components/home/sections";

export type HomeCourse = {
  id: string;
  title: string;
  status: string;
  cover: string;
  instrument: string;
  students: number;
  href: string;
};
export type HomeSession = {
  id: string;
  title: string;
  startsAt: number;
  meetingUrl: string | null;
  subtitle: string;
};
export type HomeTodo = { text: string; href: string; hot?: boolean };
export type TeacherHomeData = {
  now: number;
  name: string;
  avatar: string | null;
  courses: HomeCourse[];
  activeTotal: number;
  todayCount: number;
  next: HomeSession | null;
  todos: HomeTodo[];
  canCreate: boolean;
};

const SHORTCUTS = [
  { label: "Programar clase", href: "/docente/clases", icon: CalendarPlus },
  { label: "Dejar una tarea", href: "/docente/tareas", icon: ClipboardCheck },
  { label: "Subir contenido", href: "/docente/contenido", icon: FolderUp },
  { label: "Mis estudiantes", href: "/docente/estudiantes", icon: Users },
  { label: "Ver ganancias", href: "/docente/pagos", icon: WalletCards },
] as const;
const CREATE = {
  label: "Crear curso",
  href: "/docente/cursos/nuevo",
  icon: BookPlus,
} as const;
// Sin permiso para crear cursos, ese lugar lo ocupa el calendario.
const CALENDAR = {
  label: "Mi calendario",
  href: "/docente/calendario",
  icon: CalendarDays,
} as const;

export const TZ = "America/Bogota";
export const dayKey = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(ms);
const time = (ms: number) =>
  new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  }).format(ms);
const today = (now: number) =>
  new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  }).format(now);
const students = (n: number) =>
  `${n} ${n === 1 ? "estudiante" : "estudiantes"}`;

function dayLabel(ms: number, now: number) {
  if (dayKey(ms) === dayKey(now)) return "Hoy";
  if (dayKey(ms) === dayKey(now + 864e5)) return "Mañana";
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: TZ,
  }).format(ms);
}

function until(ms: number, now: number) {
  const min = Math.round((ms - now) / 60000);
  if (min <= 0) return "ahora";
  if (min < 60) return `en ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `en ${h} h${min % 60 ? ` ${min % 60} min` : ""}`;
  const d = Math.round(h / 24);
  return `en ${d} ${d === 1 ? "día" : "días"}`;
}

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** Inicio del panel del maestro: cartel con su próxima clase, atajos, cursos y pendientes. */
export function TeacherHomeView({
  now,
  name,
  avatar,
  courses,
  activeTotal,
  todayCount,
  next,
  todos,
  canCreate,
}: TeacherHomeData) {
  const shortcuts = [
    ...SHORTCUTS.slice(0, 4),
    canCreate ? CREATE : CALENDAR,
    SHORTCUTS[4],
  ];
  const firstName = name.split(" ")[0] ?? "";
  const nextMs = next?.startsAt ?? 0;
  return (
    <>
      {/* Cartel de bienvenida */}
      <section className="relative overflow-hidden rounded-[32px] bg-brand p-7 text-on-brand md:p-12">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-[0.16em] uppercase">
              {today(now)}
            </p>
            <h1 className="display mt-4 text-[clamp(2.6rem,8vw,5.5rem)] leading-[0.88]">
              Hola{firstName ? `, ${firstName}` : ""}.
            </h1>
            <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t-2 border-dashed border-on-brand/30 pt-6">
              {[
                [courses.length, courses.length === 1 ? "curso" : "cursos"],
                [activeTotal, activeTotal === 1 ? "estudiante" : "estudiantes"],
                [todayCount, todayCount === 1 ? "clase hoy" : "clases hoy"],
              ].map(([n, l]) => (
                <div key={String(l)} className="flex items-baseline gap-2">
                  <dt className="order-2 text-xs font-extrabold tracking-[0.12em] uppercase">
                    {l}
                  </dt>
                  <dd className="display order-1 text-4xl tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div
            aria-hidden="true"
            className="relative hidden aspect-square w-56 shrink-0 rounded-full bg-ink [background-image:repeating-radial-gradient(circle,rgb(255_255_255/0.07)_0_1px,transparent_1px_5px)] motion-safe:animate-[spin_12s_linear_infinite] lg:block"
          >
            <span className="absolute inset-[28%] grid place-items-center overflow-hidden rounded-full bg-paper">
              {avatar ? (
                <Image
                  src={avatar}
                  alt=""
                  fill
                  sizes="100px"
                  className="object-cover"
                />
              ) : (
                <span className="display text-3xl text-ink">
                  {initials(name)}
                </span>
              )}
            </span>
            <span className="absolute inset-[48%] rounded-full bg-ink" />
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4 rounded-2xl bg-ink p-5 text-paper md:flex-row md:items-center md:justify-between">
          {next ? (
            <>
              <div className="flex items-center gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand text-on-brand">
                  <Video size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold tracking-[0.1em] text-brand uppercase">
                    Próxima clase · {dayLabel(nextMs, now)} {time(nextMs)} ·{" "}
                    {until(nextMs, now)}
                  </p>
                  <p className="font-bold">
                    {next.title}{" "}
                    <span className="font-normal text-muted">
                      · {next.subtitle}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {next.meetingUrl &&
                  (nextMs - now <= 15 * 60 * 1000 ? (
                    <a
                      href={next.meetingUrl}
                      {...(isExternal(next.meetingUrl)
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                      className="btn btn-primary btn-sm"
                    >
                      <Video size={16} aria-hidden="true" />{" "}
                      {isExternal(next.meetingUrl)
                        ? "Entrar a la clase"
                        : "Entrar al aula"}
                    </a>
                  ) : (
                    <span className="btn btn-ghost btn-sm cursor-default opacity-60">
                      <Video size={16} aria-hidden="true" /> Entrar · se abre 15
                      min antes
                    </span>
                  ))}
                <Link
                  href={`/docente/clases/${next.id}`}
                  className="btn btn-ghost btn-sm"
                >
                  Asistencia
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="flex items-center gap-3 font-semibold">
                <CalendarPlus
                  size={20}
                  aria-hidden="true"
                  className="shrink-0 text-brand"
                />{" "}
                No tienes clases programadas.
              </p>
              <Link
                href="/docente/clases"
                className="btn btn-primary btn-sm self-start md:self-auto"
              >
                Programar una clase
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Atajos */}
      <nav
        aria-label="Atajos"
        className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3"
      >
        {shortcuts.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-ink-soft p-5 transition-colors hover:border-brand"
          >
            <span className="flex items-center gap-3 font-bold">
              <a.icon
                size={20}
                aria-hidden="true"
                className="shrink-0 text-brand"
              />{" "}
              {a.label}
            </span>
            <ArrowUpRight
              size={16}
              aria-hidden="true"
              className="hidden shrink-0 text-muted transition-colors group-hover:text-brand sm:block"
            />
          </Link>
        ))}
      </nav>

      {/* Cursos */}
      <section aria-labelledby="t-cursos" className="mt-16">
        <div className="flex items-end justify-between gap-4">
          <h2
            id="t-cursos"
            className="display text-[clamp(1.9rem,4vw,2.75rem)] leading-none"
          >
            Tus cursos.
          </h2>
          {courses.length > 0 && (
            <Link
              href="/docente/cursos"
              className="text-sm font-bold text-brand"
            >
              Ver todos
            </Link>
          )}
        </div>
        {courses.length ? (
          <ul className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pt-3 pb-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {courses.map((c, i) => (
              <li key={c.id} className="shrink-0 snap-start">
                <Link
                  href={c.href}
                  style={{ rotate: `${[-1.5, 1, -1, 1.5][i % 4]}deg` }}
                  className={`${tiltCard} flex h-full w-[15.5rem] flex-col overflow-hidden bg-surface`}
                >
                  <span className="relative block aspect-[4/3]">
                    <Image
                      src={c.cover}
                      alt=""
                      fill
                      sizes="248px"
                      className="object-cover"
                    />
                    {c.status !== "active" && (
                      <span className="absolute top-3 left-3 rounded-full bg-ink/85 px-2.5 py-1 text-xs font-bold backdrop-blur">
                        No publicado
                      </span>
                    )}
                  </span>
                  <span className="flex flex-1 flex-col p-5">
                    {c.instrument && (
                      <span className="text-xs font-bold text-brand">
                        {c.instrument}
                      </span>
                    )}
                    <span className="display mt-1 text-[1.2rem] leading-tight">
                      {c.title}
                    </span>
                    <span className="mt-auto flex items-center justify-between gap-2 pt-5 text-sm">
                      <span className="flex items-center gap-1.5 text-muted">
                        <Users size={14} aria-hidden="true" />{" "}
                        {students(c.students)}
                      </span>
                      <ArrowDot />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 flex flex-col items-start gap-4 rounded-2xl border border-dashed border-line-strong p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              {canCreate
                ? "Aún no tienes cursos. Crea el primero o espera a que la academia te asigne uno."
                : "Aún no tienes cursos. Cuando la academia te asigne uno, aparecerá aquí."}
            </p>
            {canCreate && (
              <Link
                href="/docente/cursos/nuevo"
                className="btn btn-primary btn-sm"
              >
                <BookPlus size={16} aria-hidden="true" /> Crear curso
              </Link>
            )}
          </div>
        )}
      </section>

      {/* Pendientes */}
      <section aria-labelledby="t-pendientes" className="mt-10 max-w-3xl">
        <h2
          id="t-pendientes"
          className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
        >
          Para hacer
        </h2>
        {todos.length ? (
          <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-2">
            {todos.map((t) => (
              <li key={t.text}>
                <Link
                  href={t.href}
                  className="flex items-center gap-3 rounded-2xl border border-line p-4 transition-colors hover:border-line-strong"
                >
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${t.hot ? "bg-brand" : "bg-muted-2"}`}
                  />
                  <span className="min-w-0 flex-1 text-sm font-semibold">
                    {t.text}
                  </span>
                  <ArrowUpRight
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-muted"
                  />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 flex items-center gap-3 rounded-2xl border border-line p-4 text-sm font-semibold">
            <CircleCheck
              size={18}
              aria-hidden="true"
              className="shrink-0 text-success"
            />{" "}
            Estás al día. No tienes nada pendiente.
          </p>
        )}
      </section>
    </>
  );
}

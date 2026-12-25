import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  CircleCheck,
  Play,
  RefreshCw,
  Upload,
} from "lucide-react";
import { WeekStaff, type WeekItem } from "@/components/student/week-staff";
import { WAITING_TEXT, type CourseWaiting } from "@/lib/student";

export type HomeCourse = {
  id: string;
  title: string;
  status: "active" | "paused" | "completed";
  photo: string;
  done: number;
  total: number;
  pct: number;
  next: { id: string; title: string } | null;
  certificateId: string | null;
  waiting: CourseWaiting;
};
export type HomeTask = {
  id: string;
  title: string;
  course: string;
  when: string;
  late: boolean;
};
export type StudentHomeProps = {
  name: string;
  nowMs: number;
  days: string[];
  week: WeekItem[];
  later: string | null;
  courses: HomeCourse[];
  tasks: HomeTask[];
  /** Todas las que faltan, aunque aquí solo se muestren las primeras. */
  tasksTotal: number;
  graded: { id: string; title: string; grade: string } | null;
};

const H2 = "display text-[clamp(1.8rem,4vw,2.6rem)]";

/** Qué dice cada tarjeta según cómo va el curso. */
function cardText(c: HomeCourse) {
  const count = c.total ? `${c.done} de ${c.total} lecciones hechas` : "";
  if (c.status === "paused")
    return {
      top: "En pausa",
      main: c.title,
      bottom: "Reactiva tu acceso para seguir",
      href: "/panel/suscripcion",
    };
  const base = `/panel/cursos/${c.id}`;
  if (c.status === "completed")
    return { top: "Terminado", main: c.title, bottom: count, href: base };
  if (c.waiting)
    return {
      top: count,
      main: c.title,
      bottom: WAITING_TEXT[c.waiting],
      href: base,
    };
  if (c.next)
    return {
      top: c.title,
      main: c.next.title,
      bottom: count,
      href: `${base}?leccion=${c.next.id}`,
    };
  return {
    top: "En curso",
    main: c.title,
    bottom: c.total
      ? "Ya viste todas las lecciones"
      : "Tu maestro está preparando las lecciones",
    href: base,
  };
}

function CourseCard({ course: c, wide }: { course: HomeCourse; wide: boolean }) {
  const t = cardText(c);
  const Icon = c.status === "paused" ? RefreshCw : Play;
  return (
    <li className="relative min-w-0">
      <Link
        href={t.href}
        className={`group relative isolate flex min-h-[15rem] w-full flex-col justify-end overflow-hidden rounded-3xl ${wide ? "aspect-[4/3] md:aspect-[5/2]" : "aspect-[4/3] md:aspect-[16/11]"}`}
      >
        <Image
          src={c.photo}
          alt=""
          fill
          sizes={
            wide
              ? "(min-width: 768px) 1100px, 100vw"
              : "(min-width: 768px) 540px, 100vw"
          }
          className={`-z-20 object-cover transition-transform duration-500 ease-out-expo group-hover:scale-[1.04] ${c.status === "paused" ? "grayscale" : ""}`}
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(7_7_7/0.94)_12%,rgb(7_7_7/0.2)_75%)]"
        />
        <span className="flex items-end justify-between gap-4 p-5 md:p-6">
          <span className="min-w-0">
            <span className="line-clamp-2 text-sm text-paper/80">{t.top}</span>
            <span className="display mt-1.5 line-clamp-3 pt-[0.12em] text-[1.55rem] leading-[0.98] break-words lg:text-[1.3rem] xl:text-[1.8rem]">
              {t.main}
            </span>
            {t.bottom && (
              <span className="mt-2.5 block text-sm text-paper/80">
                {t.bottom}
              </span>
            )}
          </span>
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-paper text-ink transition-colors group-hover:bg-brand group-hover:text-on-brand">
            <Icon
              size={22}
              fill={c.status === "paused" ? "none" : "currentColor"}
              aria-hidden="true"
              className={c.status === "paused" ? "" : "translate-x-0.5"}
            />
          </span>
        </span>
        <span
          role="progressbar"
          aria-valuenow={c.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Avance en ${c.title}`}
          className="block h-1.5 shrink-0 bg-paper/25"
        >
          <span
            className="block h-full bg-brand"
            style={{ width: `${c.pct}%` }}
          />
        </span>
      </Link>
      {c.certificateId && (
        <Link
          href={`/panel/certificados/${c.certificateId}`}
          aria-label={`Certificado de ${c.title}`}
          className="btn btn-sm absolute top-4 right-4 bg-paper text-ink hover:bg-brand hover:text-on-brand"
        >
          <Award size={16} aria-hidden="true" /> Certificado
        </Link>
      )}
    </li>
  );
}

/** Resumen del estudiante: su semana en un pentagrama, sus cursos y lo que debe entregar. */
export function StudentHomeView(p: StudentHomeProps) {
  const heading = p.name ? `Hola, ${p.name}.` : "Hola.";
  const started = p.courses.length > 0 || p.week.length > 0 || p.later !== null;
  return (
    <>
      {started ? (
        <WeekStaff
          heading={heading}
          days={p.days}
          items={p.week}
          later={p.later}
          nowMs={p.nowMs}
        />
      ) : (
        <h1 className="display text-[clamp(2.3rem,6vw,4rem)] break-words">
          {heading}
        </h1>
      )}

      <section
        aria-labelledby="t-cursos"
        className={started ? "mt-14" : "mt-8"}
      >
        {p.courses.length ? (
          <>
            <div className="flex items-end justify-between gap-4">
              <h2 id="t-cursos" className={H2}>
                Sigue donde ibas
              </h2>
              <Link
                href="/panel/cursos"
                className="shrink-0 py-2 text-sm font-bold text-brand hover:underline"
              >
                Mis cursos
              </Link>
            </div>
            <ul
              className={`mt-6 grid gap-4 ${p.courses.length > 1 ? "md:grid-cols-2" : ""}`}
            >
              {p.courses.map((c) => (
                <CourseCard
                  key={c.id}
                  course={c}
                  wide={p.courses.length === 1}
                />
              ))}
            </ul>
          </>
        ) : (
          <div className="flex flex-col items-start gap-6 rounded-[32px] border border-line bg-ink-soft p-7 md:p-11">
            <h2 id="t-cursos" className={H2}>
              Elige tu primer curso
            </h2>
            <p className="max-w-md text-lg text-muted">
              Todavía no tienes cursos. Cuando te inscribas, aquí verás tus
              clases, tus lecciones y tus tareas.
            </p>
            <Link href="/cursos" className="btn btn-primary">
              Explorar cursos <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {(p.courses.length > 0 || p.tasksTotal > 0) && (
        <section aria-labelledby="t-tareas" className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <h2 id="t-tareas" className={H2}>
              Por entregar
            </h2>
            {p.tasksTotal > p.tasks.length && (
              <Link
                href="/panel/tareas"
                className="shrink-0 py-2 text-sm font-bold text-brand hover:underline"
              >
                Ver las {p.tasksTotal}
              </Link>
            )}
          </div>
          {p.tasks.length ? (
            <ul className="mt-5 border-t border-line">
              {p.tasks.map((t) => (
                <li key={t.id} className="border-b border-line">
                  <Link
                    href={`/panel/tareas?tarea=${t.id}`}
                    className="group flex items-center gap-4 py-5"
                  >
                    <Upload
                      size={20}
                      aria-hidden="true"
                      className="shrink-0 text-brand"
                    />
                    <span className="min-w-0 flex-1 md:flex md:items-baseline md:gap-4">
                      <span className="block text-lg font-bold break-words group-hover:text-brand">
                        {t.title}
                      </span>
                      <span className="block text-sm text-muted">
                        {t.course}
                      </span>
                    </span>
                    <span
                      className={`max-w-[38%] shrink-0 text-right text-sm font-semibold ${t.late ? "text-danger" : ""}`}
                    >
                      {t.when}
                    </span>
                    <ArrowUpRight
                      size={18}
                      aria-hidden="true"
                      className="hidden shrink-0 text-muted sm:block"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 border-t border-line pt-5 text-muted">
              Estás al día: no tienes tareas por entregar.
            </p>
          )}
          {p.graded && (
            <p className="mt-5 flex items-start gap-3 text-sm text-muted">
              <CircleCheck
                size={18}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-success"
              />
              <span>
                Ya calificaron{" "}
                <Link
                  href={`/panel/tareas?tarea=${p.graded.id}`}
                  className="underline-offset-4 hover:underline"
                >
                  «{p.graded.title}»
                </Link>
                : <strong className="text-paper">{p.graded.grade}</strong>
              </span>
            </p>
          )}
        </section>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Download, Lightbulb } from "lucide-react";
import { PageSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { money, number } from "@/lib/admin/shared";
import {
  PERIODS,
  type SiteAnalytics,
  dayLabel,
  hourLabel,
  loadSiteAnalytics,
  parseDays,
} from "@/lib/admin/site-analytics";

export const metadata: Metadata = { title: "Analítica" };

const pct = (a: number, b: number) =>
  b
    ? `${((a / b) * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`
    : "—";
const plural = (n: number, one: string, many: string) =>
  `${number(n)} ${n === 1 ? one : many}`;

/* ───────────────────────── Piezas ───────────────────────── */

function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="min-w-0 rounded-2xl border border-line bg-surface"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <h2 className="text-sm font-bold">{title}</h2>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Kpi({
  label,
  value,
  hint,
  spark,
}: {
  label: string;
  value: string;
  hint: string;
  spark?: { date: string; views: number }[];
}) {
  const max = Math.max(1, ...(spark ?? []).map((d) => d.views));
  return (
    <div className="grid min-w-0 content-start gap-2 rounded-2xl border border-line bg-surface p-4">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <div className="flex items-end justify-between gap-3">
        <span className="display truncate text-[2rem] tabular-nums">
          {value}
        </span>
        {spark && (
          <div
            className="flex h-8 w-20 shrink-0 items-end gap-px"
            aria-hidden="true"
          >
            {spark.map((d) => (
              <div
                key={d.date}
                className={`flex-1 rounded-sm ${d.views ? "bg-brand" : "bg-surface-3"}`}
                style={{
                  height: d.views
                    ? `${Math.max(8, (d.views / max) * 100)}%`
                    : 2,
                }}
              />
            ))}
          </div>
        )}
      </div>
      <span className="text-xs text-muted">{hint}</span>
    </div>
  );
}

/** Barras por día; el mejor día en naranja con su cifra. */
function DailyChart({ daily }: { daily: SiteAnalytics["site"]["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.views));
  const best = daily.reduce((m, d) => (d.views > m.views ? d : m), daily[0]);
  const empty = daily.every((d) => d.views === 0);
  const short = daily.length <= 7;
  return (
    <figure className="m-0 pt-6">
      <div className="relative h-[210px]" aria-hidden="true">
        <div className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="border-t border-line/60" />
          ))}
        </div>
        <div
          className={`relative flex h-full items-end ${daily.length > 45 ? "gap-px" : "gap-[3px] sm:gap-1.5"}`}
        >
          {daily.map((d) => {
            const top = !empty && d.date === best.date;
            return (
              <div
                key={d.date}
                className="group relative flex h-full flex-1 items-end justify-center"
              >
                <div
                  className={`w-full ${short ? "max-w-14" : ""} rounded-t-[3px] ${top ? "bg-brand" : d.views ? "bg-paper/55 group-hover:bg-paper" : "bg-surface-3"}`}
                  style={{
                    height: d.views
                      ? `${Math.max(2, (d.views / max) * 100)}%`
                      : 2,
                  }}
                />
                {top && (
                  <span className="absolute -top-7 left-1/2 -translate-x-1/2 rounded-md bg-brand px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-on-brand">
                    {number(d.views)}
                  </span>
                )}
                {!top && d.views > 0 && (
                  <span className="pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 rounded-md bg-paper px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-ink opacity-0 group-hover:opacity-100">
                    {dayLabel(d.date)} · {number(d.views)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {empty && (
          <p className="absolute inset-0 grid place-items-center text-sm text-muted">
            Aún no hay visitas en este periodo.
          </p>
        )}
      </div>
      {short ? (
        <div
          className="mt-2 flex gap-1.5 text-xs text-muted capitalize"
          aria-hidden="true"
        >
          {daily.map((d) => (
            <span key={d.date} className="flex-1 text-center">
              {new Date(`${d.date}T12:00:00`).toLocaleDateString("es-CO", {
                weekday: "short",
              })}
            </span>
          ))}
        </div>
      ) : (
        <div
          className="mt-2 flex justify-between text-xs text-muted"
          aria-hidden="true"
        >
          <span>{dayLabel(daily[0].date)}</span>
          <span>{dayLabel(daily[Math.floor(daily.length / 2)].date)}</span>
          <span>{dayLabel(daily.at(-1)!.date)}</span>
        </div>
      )}
      <figcaption className="sr-only">
        Páginas vistas por día:{" "}
        {daily
          .filter((d) => d.views)
          .map((d) => `${dayLabel(d.date)} ${d.views}`)
          .join(", ") || "ninguna"}
        .
      </figcaption>
    </figure>
  );
}

function Funnel({ steps }: { steps: SiteAnalytics["funnel"] }) {
  const top = Math.max(1, steps[0].value);
  return (
    <ol className="grid gap-2.5">
      {steps.map((f, i) => (
        <li
          key={f.label}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5"
        >
          <div className="min-w-0">
            <span className="font-semibold">{f.label}</span>
            {i > 0 && (
              <span className="ml-2 text-xs text-muted">
                {pct(f.value, steps[i - 1].value)} del paso anterior
              </span>
            )}
          </div>
          <span className="font-bold tabular-nums">{number(f.value)}</span>
          <div className="col-span-2 h-2.5 overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full bg-brand"
              style={{
                width: f.value
                  ? `${Math.min(100, Math.max(2, Math.sqrt(f.value / top) * 100))}%`
                  : 0,
              }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

function CourseTable({ a }: { a: SiteAnalytics }) {
  const max = Math.max(1, ...a.courses.map((c) => c.views));
  if (!a.courses.length)
    return <p className="text-sm text-muted">Aún no hay cursos publicados.</p>;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">Rendimiento por curso</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="pb-3 font-semibold">Curso</th>
              <th className="pb-3 font-semibold">Vistas</th>
              <th className="pb-3 text-right font-semibold">Inscritos</th>
              <th className="pb-3 text-right font-semibold">Nuevos</th>
              <th className="pb-3 text-right font-semibold">Conversión</th>
              <th className="pb-3 text-right font-semibold">Avance</th>
              <th className="pb-3 text-right font-semibold">Ingresos</th>
            </tr>
          </thead>
          <tbody>
            {a.courses.map((c) => (
              <tr key={c.id} className="border-t border-line">
                <td className="py-3 pr-4 font-semibold">
                  <Link
                    href={`/admin/cursos/${c.id}`}
                    className="hover:underline"
                  >
                    {c.title}
                  </Link>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    <div className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-paper/70"
                        style={{ width: `${(c.views / max) * 100}%` }}
                      />
                    </div>
                    <span
                      className={`tabular-nums ${c.views ? "" : "text-danger"}`}
                    >
                      {number(c.views)}
                    </span>
                  </div>
                </td>
                <td className="py-3 text-right tabular-nums">
                  {number(c.enrolled)}
                </td>
                <td className="py-3 text-right text-muted tabular-nums">
                  {number(c.recent)}
                </td>
                <td className="py-3 text-right text-muted tabular-nums">
                  {c.visits ? pct(c.recent, c.visits) : "—"}
                </td>
                <td className="py-3 text-right tabular-nums">
                  {c.enrolled
                    ? `${Math.round(c.progress / c.enrolled)} %`
                    : "—"}
                </td>
                <td className="py-3 text-right font-semibold tabular-nums">
                  {money(c.revenue, a.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Vistas, nuevos e ingresos son del periodo elegido. Conversión =
        inscripciones nuevas ÷ visitas al curso. Ingresos solo en {a.currency}.
      </p>
    </>
  );
}

function PageList({ pages }: { pages: SiteAnalytics["pages"] }) {
  if (!pages.length)
    return <p className="text-sm text-muted">Sin visitas todavía.</p>;
  const max = pages[0].views;
  return (
    <ul className="grid gap-3">
      {pages.map((p) => (
        <li key={p.pagePath} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold">
              {p.label}{" "}
              <span className="font-normal text-muted-2">{p.pagePath}</span>
            </span>
            <span className="shrink-0 text-muted tabular-nums">
              {number(p.views)}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${(p.views / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Franja de 24 horas: más naranja = más visitas. */
function Hours({ hours }: { hours: number[] }) {
  const max = Math.max(1, ...hours);
  const peak = hours.indexOf(Math.max(...hours));
  return (
    <figure className="m-0">
      <div
        className="grid grid-cols-12 gap-1 sm:grid-cols-24"
        aria-hidden="true"
      >
        {hours.map((n, h) => (
          <div key={h} className="grid gap-1">
            <div
              title={`${hourLabel(h)}: ${n}`}
              className="h-12 rounded-md"
              style={{
                background: n
                  ? `rgb(255 90 0 / ${0.12 + (n / max) * 0.88})`
                  : "var(--color-surface-3)",
              }}
            />
            <span
              className={`text-center text-[0.6rem] text-muted ${h % 3 ? "opacity-0" : ""}`}
            >
              {h}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-sm text-muted">
        {hours.some(Boolean) ? (
          <>
            Hora con más visitas:{" "}
            <strong className="text-paper">{hourLabel(peak)}</strong> (hora de
            Colombia)
          </>
        ) : (
          "Aún no hay visitas en este periodo."
        )}
      </figcaption>
    </figure>
  );
}

/* ───────────────────────── Página ───────────────────────── */

async function AnalyticsContent({
  searchParams,
}: {
  searchParams: PageProps<"/admin/analitica">["searchParams"];
}) {
  const { supabase } = await requireAdmin();
  const days = parseDays((await searchParams).dias);
  const a = await loadSiteAnalytics(supabase, days);

  const periods = (
    <div className="flex flex-wrap items-center gap-2">
      <nav
        aria-label="Periodo"
        className="inline-flex rounded-full border border-line p-1"
      >
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={p === 30 ? "/admin/analitica" : `/admin/analitica?dias=${p}`}
            aria-current={p === days ? "page" : undefined}
            className="rounded-full px-3 py-1.5 text-xs font-bold text-muted hover:text-paper aria-[current=page]:bg-paper aria-[current=page]:text-ink"
          >
            {p} días
          </Link>
        ))}
      </nav>
      <a
        href={`/admin/analitica/csv?dias=${days}`}
        className="btn btn-ghost btn-sm"
        download
      >
        <Download size={15} aria-hidden="true" /> Exportar CSV
      </a>
    </div>
  );

  if ("error" in a) {
    return (
      <>
        <Header actions={periods} />
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm"
        >
          No se pudo cargar la analítica. Recarga la página en un momento.
        </p>
      </>
    );
  }

  const s = a.site;
  const [visits, courseVisits, registrations, enrollments, payments] =
    a.funnel.map((f) => f.value);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Header actions={periods} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi
          label="Visitas"
          value={number(visits)}
          hint="Cada pestaña abierta cuenta una vez"
          spark={s.daily.slice(-14)}
        />
        <Kpi
          label="Páginas vistas"
          value={number(s.views)}
          hint={
            visits
              ? `${(s.views / visits).toFixed(1)} por visita`
              : "Sin visitas"
          }
        />
        <Kpi
          label="Vieron un curso"
          value={number(courseVisits)}
          hint={`${pct(courseVisits, visits)} de las visitas`}
        />
        <Kpi
          label="Registros"
          value={number(registrations)}
          hint={`${pct(registrations, visits)} de las visitas`}
        />
        <Kpi
          label="Inscripciones"
          value={number(enrollments)}
          hint={`${pct(enrollments, registrations)} de los registros`}
        />
        <Kpi
          label="Ingresos"
          value={money(a.revenue, a.currency)}
          hint={plural(payments, "pago aprobado", "pagos aprobados")}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel
          title="Páginas vistas por día"
          action={
            <span className="flex items-center gap-3 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-sm bg-paper/55"
                />{" "}
                Día
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-sm bg-brand"
                />{" "}
                Mejor día
              </span>
            </span>
          }
        >
          <DailyChart daily={s.daily} />
        </Panel>
        <Panel title="Embudo">
          <Funnel steps={a.funnel} />
        </Panel>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel title="Rendimiento por curso">
          <CourseTable a={a} />
        </Panel>
        <Panel
          title="Hallazgos"
          action={
            <Lightbulb size={16} aria-hidden="true" className="text-brand" />
          }
        >
          {a.insights.length ? (
            <ul className="grid gap-4">
              {a.insights.map((t) => (
                <li key={t.title} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${t.hot ? "bg-brand" : "bg-muted-2"}`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{t.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{t.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              Cuando haya visitas en este periodo, aquí aparecerá lo más
              importante en palabras.
            </p>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Panel title="Páginas más vistas">
          <PageList pages={a.pages} />
        </Panel>
        <Panel title="Visitas por hora">
          <Hours hours={s.hours} />
          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
            {[
              ["Estudiantes inscritos", number(a.academic.enrolled)],
              ["Cursos terminados", number(a.academic.completed)],
              ["Avance promedio", `${a.academic.avgProgress} %`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="display mt-1 text-xl tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <p className="text-xs text-muted">
        Solo cuenta el sitio público. Las {number(s.panelViews)} vistas dentro
        de los paneles de maestros y estudiantes van aparte y no se suman
        arriba.
      </p>
    </div>
  );
}

function Header({ actions }: { actions: ReactNode }) {
  return (
    <header className="mb-2 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="display text-[clamp(2rem,4vw,3rem)]">Analítica</h1>
        <p className="mt-2 text-sm text-muted">
          Visitas del sitio público, conversión y rendimiento de cada curso.
        </p>
      </div>
      {actions}
    </header>
  );
}

export default function AnalyticsPage({
  searchParams,
}: PageProps<"/admin/analitica">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnalyticsContent searchParams={searchParams} />
    </Suspense>
  );
}

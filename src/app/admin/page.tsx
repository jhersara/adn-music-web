import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarPlus,
  Plus,
  Receipt,
  TicketPercent,
  UserPlus,
} from "lucide-react";
import { PageSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { ROLE_OPTIONS, labelOf, money, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Resumen" };

type Overview = {
  metrics: {
    users: number;
    students: number;
    teachers: number;
    admins: number;
    activeCourses: number;
    featuredCourses: number;
    enrollments: number;
    activeEnrollments: number;
    paidInvoices: number;
    revenue: number;
  };
  recentUsers: {
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    createdAt: string;
  }[];
  recentEnrollments: {
    id: string;
    status: string;
    enrolledAt: string;
    student: { name: string; email: string };
    course: { title: string; category: string };
  }[];
};

type Events = {
  periodDays: number;
  totalEvents: number;
  funnel: { registrations: number; enrollments: number; payments: number };
  daily: { date: string; pageViews: number }[];
};

const TZ = "America/Bogota";
const DAY = 864e5;
const nowMs = () => Date.now();
const today = (now: number) =>
  new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  }).format(now);
const shortDate = (ms: number) =>
  new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    timeZone: TZ,
  }).format(ms);
function ago(iso: string, now: number) {
  const ms = Date.parse(iso);
  const h = Math.floor((now - ms) / 36e5);
  if (h < 1) return "Hace un momento";
  if (h < 24) return `Hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Ayer" : d < 7 ? `Hace ${d} días` : shortDate(ms);
}
const pct = (a: number, b: number) =>
  b
    ? `${((a / b) * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`
    : "—";
const plural = (n: number, one: string, many: string) =>
  `${number(n)} ${n === 1 ? one : many}`;
const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
const quoted = (titles: string[]) => titles.map((t) => `«${t}»`).join(", ");

const ACTIONS = [
  { label: "Nuevo curso", href: "/admin/cursos/nuevo", icon: Plus },
  { label: "Programar clase", href: "/admin/calendario", icon: CalendarPlus },
  { label: "Revisar pagos", href: "/admin/pagos", icon: Receipt },
  { label: "Crear descuento", href: "/admin/descuentos", icon: TicketPercent },
  { label: "Agregar usuario", href: "/admin/usuarios", icon: UserPlus },
  { label: "Ver analítica", href: "/admin/analitica", icon: BarChart3 },
];

async function Dashboard() {
  const { supabase, me } = await requireAdmin();
  const [
    overview,
    events,
    settings,
    review,
    changes,
    pendingReviews,
    pendingPayments,
  ] = await Promise.all([
    supabase.rpc("get_admin_overview"),
    supabase.rpc("get_admin_event_analytics", { p_days: 30 }),
    supabase
      .from("app_settings")
      .select("default_currency")
      .eq("key", "main")
      .maybeSingle(),
    supabase
      .from("courses")
      .select("title", { count: "exact" })
      .eq("status", "pending_review")
      .order("updated_at")
      .limit(2),
    supabase
      .from("courses")
      .select("title", { count: "exact" })
      .eq("status", "changes_requested")
      .order("updated_at")
      .limit(2),
    supabase
      .from("reviews")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  if (overview.error) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm"
      >
        No se pudieron cargar las métricas. Recarga la página en un momento.
      </p>
    );
  }

  const now = nowMs();
  const o = overview.data as Overview;
  const ev = (events.data ?? null) as Events | null;
  const currency = settings.data?.default_currency ?? "COP";
  const m = o.metrics;
  const firstName = me.name.split(" ")[0];

  const visits = ev ? ev.daily.reduce((s, d) => s + d.pageViews, 0) : 0;
  const funnel = [
    { label: "Visitas", value: visits },
    { label: "Registros", value: ev?.funnel.registrations ?? 0 },
    { label: "Inscripciones", value: ev?.funnel.enrollments ?? 0 },
    { label: "Pagos", value: ev?.funnel.payments ?? 0 },
  ];

  // Lo que pide atención ahora, de lo más urgente a lo menos.
  const todo: { text: string; href: string; hot: boolean }[] = [];
  const toReview = review.count ?? 0;
  if (toReview)
    todo.push({
      text: `${plural(toReview, "curso espera", "cursos esperan")} tu revisión: ${quoted((review.data ?? []).map((c) => c.title))}${toReview > 2 ? "…" : ""}`,
      href: "/admin/cursos?estado=revision",
      hot: true,
    });
  const reviews = pendingReviews.count ?? 0;
  if (reviews)
    todo.push({
      text: `${plural(reviews, "reseña", "reseñas")} por aprobar`,
      href: "/admin/resenas",
      hot: true,
    });
  const payments = pendingPayments.count ?? 0;
  if (payments)
    todo.push({
      text: `${plural(payments, "pago pendiente", "pagos pendientes")} de confirmación`,
      href: "/admin/pagos?estado=pending",
      hot: true,
    });
  for (const u of o.recentUsers.filter(
    (u) => u.role === "teacher" && now - Date.parse(u.createdAt) < 7 * DAY,
  ))
    todo.push({
      text: `Maestro nuevo: ${u.name}. Revisa su perfil y si puede crear cursos`,
      href: "/admin/usuarios?rol=teacher",
      hot: false,
    });
  const waiting = changes.count ?? 0;
  if (waiting)
    todo.push({
      text: `${quoted((changes.data ?? []).map((c) => c.title))}${waiting > 2 ? ` y ${waiting - 2} más` : ""}: ${waiting === 1 ? "espera" : "esperan"} los cambios que pediste al maestro`,
      href: "/admin/cursos?estado=maestros",
      hot: false,
    });

  const feed = [
    ...o.recentUsers.map((u) => ({
      id: `u${u.id}`,
      at: u.createdAt,
      who: u.name,
      what: `se registró · ${labelOf(ROLE_OPTIONS, u.role)}`,
      enroll: false,
    })),
    ...o.recentEnrollments.map((e) => ({
      id: `e${e.id}`,
      at: e.enrolledAt,
      who: e.student.name,
      what: `se inscribió en ${e.course.title}`,
      enroll: true,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 7);

  const stats = [
    {
      k: "Estudiantes",
      v: number(m.students),
      href: "/admin/usuarios?rol=student",
    },
    {
      k: "Maestros",
      v: number(m.teachers),
      href: "/admin/usuarios?rol=teacher",
    },
    {
      k: "Cursos",
      v: number(m.activeCourses),
      href: "/admin/cursos?estado=publicados",
    },
    { k: "Ingresos", v: money(m.revenue, currency), href: "/admin/pagos" },
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {/* Cartel naranja */}
      <section className="relative overflow-hidden rounded-[32px] bg-brand p-6 text-on-brand md:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full border-[28px] border-on-brand/10"
        />
        <p className="relative text-sm font-extrabold tracking-[0.12em] uppercase">
          {today(now)}
        </p>
        <h1 className="display relative mt-4 text-[clamp(3rem,9vw,7rem)]">
          Hola, {firstName}.
        </h1>
        <p className="relative mt-5 max-w-2xl text-lg font-semibold md:text-xl">
          En los últimos 30 días el sitio tuvo{" "}
          {plural(visits, "visita", "visitas")},{" "}
          {plural(funnel[1].value, "registro", "registros")} y{" "}
          {plural(funnel[2].value, "inscripción", "inscripciones")}.
        </p>
        <dl className="relative mt-8 grid grid-cols-2 gap-y-5 border-t-2 border-dashed border-on-brand/35 pt-6 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.k} className="min-w-0">
              <dt className="text-xs font-extrabold tracking-[0.1em] uppercase opacity-75">
                {s.k}
              </dt>
              <dd className="mt-1">
                <Link
                  href={s.href}
                  className="display block truncate text-[clamp(1.8rem,3.5vw,2.75rem)] tabular-nums hover:underline"
                >
                  {s.v}
                </Link>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Pendientes */}
      <section
        aria-labelledby="pendientes"
        className="rounded-[28px] border border-line bg-ink-soft p-5 md:p-7"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="pendientes" className="display text-2xl md:text-3xl">
            {todo.length ? "Pendiente ahora" : "Estás al día"}
          </h2>
          {todo.length > 0 && (
            <span className="text-sm text-muted">
              {plural(todo.length, "cosa", "cosas")}
            </span>
          )}
        </div>
        {todo.length ? (
          <ol className="mt-5 grid gap-px overflow-hidden rounded-2xl bg-line">
            {todo.map((t, i) => (
              <li key={t.text} className="bg-ink-soft">
                <Link
                  href={t.href}
                  className="group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-surface md:px-5"
                >
                  <span
                    className={`display w-8 shrink-0 text-2xl tabular-nums ${t.hot ? "text-brand" : "text-muted-2"}`}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 font-semibold">{t.text}</span>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong transition-transform group-hover:-rotate-45 group-hover:border-brand group-hover:bg-brand group-hover:text-on-brand">
                    <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-muted">
            No hay cursos por revisar, reseñas por aprobar ni pagos pendientes.
          </p>
        )}
      </section>

      {/* El camino del visitante */}
      <section
        aria-labelledby="embudo"
        className="rounded-[28px] border border-line p-5 md:p-7"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="embudo"
            className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
          >
            El camino del visitante · 30 días
          </h2>
          <Link
            href="/admin/analitica"
            className="text-sm font-semibold text-muted hover:text-paper"
          >
            Ver analítica
          </Link>
        </div>
        <ol className="mt-5 grid grid-cols-2 gap-6 md:flex md:items-end md:gap-0">
          {funnel.map((f, i) => (
            <li key={f.label} className="flex min-w-0 items-end md:flex-1">
              <div className="min-w-0">
                <p
                  className={`display text-[clamp(2.8rem,6vw,4.75rem)] tabular-nums ${i === 0 ? "text-brand" : ""}`}
                >
                  {number(f.value)}
                </p>
                <p className="mt-2 text-sm font-semibold">{f.label}</p>
                <p className="text-xs text-muted">
                  {i > 0
                    ? `${pct(f.value, funnel[i - 1].value)} del paso anterior`
                    : "Páginas vistas en el sitio"}
                </p>
              </div>
              {i < funnel.length - 1 && (
                <ArrowRight
                  size={28}
                  aria-hidden="true"
                  className="mx-auto mb-12 hidden shrink-0 text-muted-2 md:block"
                />
              )}
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Actividad */}
        <section
          aria-labelledby="ultimo"
          className="rounded-[28px] border border-line p-5 md:p-7"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="ultimo" className="display text-2xl">
              Lo último
            </h2>
            <Link
              href="/admin/inscripciones"
              className="text-sm font-semibold text-muted hover:text-paper"
            >
              Ver inscripciones
            </Link>
          </div>
          {feed.length ? (
            <ol className="mt-3 grid">
              {feed.map((a) => (
                <li
                  key={a.id}
                  className="flex min-w-0 items-center gap-3 border-b border-line py-3 last:border-0"
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-[0.7rem] font-extrabold ${a.enroll ? "bg-brand text-on-brand" : "bg-surface-3"}`}
                  >
                    {initials(a.who)}
                  </span>
                  <p className="min-w-0 flex-1 text-sm">
                    <strong className="font-semibold">{a.who}</strong>{" "}
                    <span className="text-muted">{a.what}</span>
                  </p>
                  <span className="shrink-0 text-xs text-muted">
                    {ago(a.at, now)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-muted">
              Aún no hay registros ni inscripciones.
            </p>
          )}
        </section>

        {/* Atajos */}
        <section aria-labelledby="atajos">
          <h2 id="atajos" className="display text-2xl">
            Atajos
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3">
            {ACTIONS.map((a, i) => (
              <li key={a.label}>
                <Link
                  href={a.href}
                  className={`group flex h-full min-h-28 flex-col justify-between gap-4 rounded-2xl border p-4 transition-colors ${i === 0 ? "border-brand bg-brand text-on-brand" : "border-line hover:border-paper"}`}
                >
                  <a.icon size={20} aria-hidden="true" />
                  <span className="flex items-end justify-between gap-2 leading-tight font-bold">
                    {a.label}
                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default function AdminHome() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

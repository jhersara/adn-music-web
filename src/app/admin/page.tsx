import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookOpen, GraduationCap, Plus, Receipt, Users } from "lucide-react";
import { Badge, Card, CardHeader, PageHeader, PageSkeleton, Stat } from "@/components/admin/ui";
import { BarChart, RankList } from "@/components/admin/charts";
import { requireAdmin } from "@/lib/admin/guard";
import { CATEGORY_OPTIONS, ENROLLMENT_STATUS, ROLE_OPTIONS, date, labelOf, money, number } from "@/lib/admin/shared";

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
  categoryBreakdown: { category: string; count: number }[];
  recentUsers: { id: string; name: string; email: string; role: string; isActive: boolean; createdAt: string }[];
  recentEnrollments: {
    id: string;
    status: string;
    enrolledAt: string;
    student: { name: string; email: string };
    course: { title: string; category: string };
  }[];
};

type Analytics = {
  monthly: { key: string; label: string; revenue: number; enrollments: number; completed: number }[];
  conversionRate: number;
  totalPaid: number;
  totalEnrollments: number;
};

type Events = {
  periodDays: number;
  totalEvents: number;
  topPages: { pagePath: string; count: number }[];
  funnel: { registrations: number; enrollments: number; payments: number };
  daily: { date: string; pageViews: number }[];
};

async function Dashboard() {
  const { supabase, me } = await requireAdmin();
  const [overview, analytics, events, settings, draftCourses] = await Promise.all([
    supabase.rpc("get_admin_overview"),
    supabase.rpc("get_admin_analytics"),
    supabase.rpc("get_admin_event_analytics", { p_days: 30 }),
    supabase.from("app_settings").select("default_currency").eq("key", "main").maybeSingle(),
    supabase.from("courses").select("id", { count: "exact", head: true }).eq("status", "inactive"),
  ]);

  if (overview.error || analytics.error) {
    return (
      <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm">
        No se pudieron cargar las métricas. Recarga la página en un momento.
      </p>
    );
  }

  const o = overview.data as Overview;
  const a = analytics.data as Analytics;
  const ev = (events.data ?? null) as Events | null;
  const currency = settings.data?.default_currency ?? "COP";
  const m = o.metrics;
  const firstName = me.name.split(" ")[0];

  // Visitas por semana (las últimas 4) a partir del detalle diario.
  const weeks = ev
    ? [0, 1, 2, 3].map((w) => {
        const slice = ev.daily.slice(-(w + 1) * 7, ev.daily.length - w * 7 || undefined);
        return { label: w === 0 ? "Esta sem." : `Hace ${w} sem.`, value: slice.reduce((s, d) => s + d.pageViews, 0) };
      }).reverse()
    : [];

  return (
    <>
      <PageHeader
        title={`Hola, ${firstName}`}
        description="Así va la academia hoy. Las cifras se actualizan cada vez que abres esta página."
        actions={
          <Link href="/admin/cursos/nuevo" className="btn btn-primary btn-sm">
            <Plus size={16} aria-hidden="true" /> Nuevo curso
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Ingresos totales" value={money(m.revenue, currency)} hint={`${number(m.paidInvoices)} pagos aprobados`} icon={Receipt} />
        <Stat label="Estudiantes" value={number(m.students)} hint={`${number(m.teachers)} maestros · ${number(m.admins)} admins`} icon={Users} />
        <Stat
          label="Inscripciones activas"
          value={number(m.activeEnrollments)}
          hint={`${number(m.enrollments)} en total`}
          icon={GraduationCap}
        />
        <Stat
          label="Cursos publicados"
          value={number(m.activeCourses)}
          hint={`${number(m.featuredCourses)} destacados · ${number(draftCourses.count ?? 0)} ocultos`}
          icon={BookOpen}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Ingresos de los últimos 6 meses" />
          <div className="p-5 pt-10">
            <BarChart
              label="Ingresos por mes"
              data={a.monthly.map((x) => ({ label: x.label, value: Number(x.revenue), title: x.key }))}
              format={(n) => money(n, currency)}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Inscripciones por mes" />
          <div className="p-5 pt-10">
            <BarChart
              label="Inscripciones por mes"
              data={a.monthly.map((x) => ({ label: x.label, value: x.enrollments, title: x.key }))}
              format={(n) => `${n} inscripciones`}
            />
            <p className="mt-4 text-sm text-muted">
              Conversión a pago en 6 meses: <strong className="text-paper tabular-nums">{a.conversionRate}%</strong>
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Visitas al sitio (30 días)" />
          <div className="p-5 pt-10">
            {ev && ev.totalEvents > 0 ? (
              <BarChart label="Visitas por semana" data={weeks} format={(n) => `${number(n)} visitas`} height={140} />
            ) : (
              <p className="text-sm text-muted">
                Todavía no hay visitas registradas. Se empezarán a contar cuando el sitio nuevo esté publicado.
              </p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Embudo (30 días)" />
          <div className="p-5">
            <RankList
              empty="Sin datos todavía."
              data={
                ev
                  ? [
                      { label: "Registros", value: ev.funnel.registrations },
                      { label: "Inscripciones", value: ev.funnel.enrollments },
                      { label: "Pagos", value: ev.funnel.payments },
                    ]
                  : []
              }
              format={number}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Cursos por instrumento" />
          <div className="p-5">
            <RankList
              empty="Publica tu primer curso para ver la distribución."
              data={o.categoryBreakdown.map((c) => ({ label: labelOf(CATEGORY_OPTIONS, c.category), value: c.count }))}
              format={(n) => `${n} ${n === 1 ? "curso" : "cursos"}`}
            />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Últimas inscripciones" action={<Link href="/admin/inscripciones" className="text-sm font-semibold text-muted hover:text-paper">Ver todas</Link>} />
          {o.recentEnrollments.length ? (
            <ul className="divide-y divide-line">
              {o.recentEnrollments.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{e.student.name}</p>
                    <p className="truncate text-xs text-muted">{e.course.title}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge tone={e.status === "active" ? "success" : "neutral"}>{labelOf(ENROLLMENT_STATUS, e.status)}</Badge>
                    <p className="mt-1 text-xs text-muted">{date(e.enrolledAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-muted">Aún no hay inscripciones.</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Nuevos usuarios" action={<Link href="/admin/usuarios" className="text-sm font-semibold text-muted hover:text-paper">Ver todos</Link>} />
          {o.recentUsers.length ? (
            <ul className="divide-y divide-line">
              {o.recentUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{u.name}</p>
                    <p className="truncate text-xs text-muted">{u.email}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge tone={u.role === "admin" ? "brand" : "neutral"}>{labelOf(ROLE_OPTIONS, u.role)}</Badge>
                    <p className="mt-1 text-xs text-muted">{date(u.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-muted">Aún no hay usuarios.</p>
          )}
        </Card>
      </div>
    </>
  );
}

export default function AdminHome() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

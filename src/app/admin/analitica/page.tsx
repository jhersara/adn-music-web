import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Eye, MousePointerClick, UserPlus, Wallet } from "lucide-react";
import { BarChart, RankList } from "@/components/admin/charts";
import { Card, CardHeader, PageHeader, PageSkeleton, Stat, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { money, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Analítica" };

type Events = {
  periodDays: number;
  totalEvents: number;
  eventCounts: Record<string, number>;
  topPages: { pagePath: string; count: number }[];
  daily: { date: string; pageViews: number; ctaClicks: number; registrations: number; enrollments: number; payments: number }[];
  funnel: { registrations: number; enrollments: number; payments: number };
};
type Monthly = { monthly: { key: string; label: string; revenue: number; enrollments: number; completed: number }[]; conversionRate: number };

const EVENT_LABEL: Record<string, string> = {
  page_view: "Páginas vistas",
  course_view: "Cursos vistos",
  cta_click: "Clics en botones",
  register_started: "Registros iniciados",
  register_completed: "Registros completados",
  login_completed: "Inicios de sesión",
  enrollment_started: "Inscripciones iniciadas",
  enrollment_completed: "Inscripciones completadas",
  form_submitted: "Formularios enviados",
  payment_completed: "Pagos completados",
  live_class_joined: "Entradas a clases en vivo",
};
const PERIODS = [7, 30, 90];
/** Fecha ISO de hace `n` días (componente de servidor: se calcula una vez por petición). */
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

/** Agrupa días en barras legibles: días sueltos para 7, semanas para 30 y 90. */
function bucket(daily: Events["daily"], days: number, pick: (d: Events["daily"][number]) => number) {
  if (days <= 7) {
    return daily.map((d) => ({ label: new Date(`${d.date}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short" }), value: pick(d), title: d.date }));
  }
  const size = days <= 30 ? 7 : 14;
  const out: { label: string; value: number; title: string }[] = [];
  for (let i = daily.length; i > 0; i -= size) {
    const chunk = daily.slice(Math.max(0, i - size), i);
    const first = chunk[0]?.date ?? "";
    out.unshift({
      label: new Date(`${first}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" }),
      value: chunk.reduce((s, d) => s + pick(d), 0),
      title: `${first} a ${chunk.at(-1)?.date}`,
    });
  }
  return out;
}

async function AnalyticsContent({ searchParams }: { searchParams: PageProps<"/admin/analitica">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const days = PERIODS.includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const since = daysAgo(days);

  const [events, monthly, enrollments, invoices, settings] = await Promise.all([
    supabase.rpc("get_admin_event_analytics", { p_days: days }),
    supabase.rpc("get_admin_analytics"),
    supabase.from("enrollments").select("course_id,status,progress_percent,created_at,courses(title)").limit(5000),
    supabase.from("invoices").select("amount,currency,course_id,created_at,courses(title)").eq("status", "paid").gte("created_at", since).limit(5000),
    supabase.from("app_settings").select("default_currency").limit(1).maybeSingle(),
  ]);
  const ev = events.data as Events | null;
  const m = monthly.data as Monthly | null;
  const currency = settings.data?.default_currency ?? "COP";

  // Rendimiento por curso
  type Agg = { id: string; title: string; enrolled: number; completed: number; progress: number; recent: number; revenue: number };
  const byCourse = new Map<string, Agg>();
  const get = (id: string, title?: string) => {
    let a = byCourse.get(id);
    if (!a) byCourse.set(id, (a = { id, title: title ?? "Curso", enrolled: 0, completed: 0, progress: 0, recent: 0, revenue: 0 }));
    return a;
  };
  for (const e of (enrollments.data ?? []) as unknown as { course_id: string; status: string; progress_percent: number; created_at: string; courses: { title: string } | null }[]) {
    if (e.status === "cancelled") continue;
    const a = get(e.course_id, e.courses?.title);
    a.enrolled += 1;
    a.progress += e.progress_percent ?? 0;
    if (e.status === "completed") a.completed += 1;
    if (e.created_at >= since) a.recent += 1;
  }
  for (const i of (invoices.data ?? []) as unknown as { amount: number; currency: string; course_id: string | null; courses: { title: string } | null }[]) {
    if (!i.course_id || i.currency !== currency) continue;
    get(i.course_id, i.courses?.title).revenue += Number(i.amount);
  }
  const courses = [...byCourse.values()].sort((a, b) => b.revenue - a.revenue || b.enrolled - a.enrolled);
  const totalEnrolled = courses.reduce((s, c) => s + c.enrolled, 0);
  const totalCompleted = courses.reduce((s, c) => s + c.completed, 0);
  const avgProgress = totalEnrolled ? Math.round(courses.reduce((s, c) => s + c.progress, 0) / totalEnrolled) : 0;
  const periodRevenue = courses.reduce((s, c) => s + c.revenue, 0);

  const views = ev?.eventCounts.page_view ?? 0;
  const funnel = ev?.funnel ?? { registrations: 0, enrollments: 0, payments: 0 };
  const rate = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "—");

  return (
    <>
      <nav aria-label="Periodo" className="mb-6 flex flex-wrap gap-1">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={p === 30 ? "/admin/analitica" : `/admin/analitica?dias=${p}`}
            aria-current={p === days ? "page" : undefined}
            className="rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-paper aria-[current=page]:border-paper aria-[current=page]:text-paper"
          >
            Últimos {p} días
          </Link>
        ))}
      </nav>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Páginas vistas" value={number(views)} hint={`${number(ev?.eventCounts.course_view ?? 0)} vistas de cursos`} icon={Eye} />
        <Stat label="Registros" value={number(funnel.registrations)} hint={`Conversión de visitas: ${rate(funnel.registrations, views)}`} icon={UserPlus} />
        <Stat label="Inscripciones" value={number(funnel.enrollments)} hint={`${rate(funnel.enrollments, funnel.registrations)} de los registros`} icon={MousePointerClick} />
        <Stat label="Ingresos del periodo" value={money(periodRevenue, currency)} hint={`${number(funnel.payments)} pagos completados`} icon={Wallet} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Visitas" />
          <div className="p-5 pt-10">
            {ev && ev.totalEvents > 0 ? (
              <BarChart label="Páginas vistas" data={bucket(ev.daily, days, (d) => d.pageViews)} format={(n) => `${number(n)} visitas`} />
            ) : (
              <p className="text-sm text-muted">Todavía no hay visitas en este periodo. El sitio nuevo ya las cuenta desde hoy; aparecerán aquí a medida que lleguen.</p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Embudo" />
          <div className="p-5">
            <RankList
              empty="Sin datos todavía."
              format={number}
              data={[
                { label: "Visitas", value: views },
                { label: "Registros", value: funnel.registrations },
                { label: "Inscripciones", value: funnel.enrollments },
                { label: "Pagos", value: funnel.payments },
              ]}
            />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Páginas más vistas" />
          <div className="p-5">
            <RankList empty="Sin visitas todavía." format={(n) => `${number(n)}`} data={(ev?.topPages ?? []).map((p) => ({ label: p.pagePath, value: p.count }))} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Todos los eventos" />
          <div className="p-5">
            <RankList
              empty="Sin eventos todavía."
              format={number}
              data={Object.entries(ev?.eventCounts ?? {})
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => ({ label: EVENT_LABEL[k] ?? k, value: v }))}
            />
          </div>
        </Card>
      </div>

      <h2 className="mt-10 mb-4 text-lg font-black tracking-[-0.02em]">Rendimiento académico</h2>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Estudiantes inscritos" value={number(totalEnrolled)} hint="Sin contar cancelados" />
        <Stat label="Tasa de finalización" value={rate(totalCompleted, totalEnrolled)} hint={`${number(totalCompleted)} cursos terminados`} />
        <Stat label="Avance promedio" value={`${avgProgress}%`} hint="De todas las inscripciones" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Cursos" />
          <div className="p-4">
            {courses.length ? (
              <Table label="Rendimiento por curso" head={<><th>Curso</th><th>Inscritos</th><th>Nuevos</th><th>Terminados</th><th>Avance</th><th>Ingresos</th></>}>
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.title}</td>
                    <td className="tabular-nums">{number(c.enrolled)}</td>
                    <td className="tabular-nums text-muted">{number(c.recent)}</td>
                    <td className="tabular-nums">{rate(c.completed, c.enrolled)}</td>
                    <td className="tabular-nums">{c.enrolled ? Math.round(c.progress / c.enrolled) : 0}%</td>
                    <td className="font-semibold tabular-nums">{money(c.revenue, currency)}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <p className="p-1 text-sm text-muted">Aún no hay inscripciones.</p>
            )}
            <p className="mt-3 text-xs text-muted">«Nuevos» e «Ingresos» son del periodo elegido. Ingresos solo en {currency}.</p>
          </div>
        </Card>
        <Card>
          <CardHeader title="Cursos terminados por mes" />
          <div className="p-5 pt-10">
            <BarChart label="Cursos terminados por mes" data={(m?.monthly ?? []).map((x) => ({ label: x.label, value: x.completed, title: x.key }))} format={(n) => `${n} terminados`} />
          </div>
        </Card>
      </div>
    </>
  );
}

export default function AnalyticsPage({ searchParams }: PageProps<"/admin/analitica">) {
  return (
    <>
      <PageHeader title="Analítica" description="Visitas del sitio, conversión y rendimiento de cada curso." />
      <Suspense fallback={<PageSkeleton />}>
        <AnalyticsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

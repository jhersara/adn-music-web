import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Periodos que se pueden elegir en Analítica (días). */
export const PERIODS = [7, 30, 90] as const;
export const parseDays = (value: unknown) =>
  PERIODS.includes(Number(value) as (typeof PERIODS)[number])
    ? Number(value)
    : 30;

type SiteRpc = {
  periodDays: number;
  views: number;
  visits: number;
  panelViews: number;
  courseVisits: number;
  registrations: number;
  enrollments: number;
  payments: number;
  daily: { date: string; views: number; visits: number }[];
  hours: number[];
  topPages: { pagePath: string; views: number; visits: number }[];
  courseViews: { courseId: string; views: number; visits: number }[];
};

export type CourseRow = {
  id: string;
  title: string;
  slug: string | null;
  views: number;
  visits: number;
  enrolled: number;
  recent: number;
  completed: number;
  progress: number;
  revenue: number;
};

const PAGE_NAMES: Record<string, string> = {
  "/": "Inicio",
  "/cursos": "Cursos",
  "/maestros": "Maestros",
  "/clases": "Clases",
  "/login": "Iniciar sesión",
  "/registro": "Registro",
  "/recuperar": "Recuperar contraseña",
  "/restablecer": "Nueva contraseña",
  "/terminos": "Términos",
  "/privacidad": "Privacidad",
};

/** Todo lo que muestra Analítica para un periodo: sitio público, embudo, cursos y hallazgos. */
export async function loadSiteAnalytics(
  supabase: SupabaseClient,
  days: number,
) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const [site, courses, enrollments, invoices, settings] = await Promise.all([
    supabase.rpc("get_admin_site_analytics", { p_days: days }),
    supabase
      .from("courses")
      .select("id,title,slug,status")
      .in("status", ["active"])
      .order("sort_order")
      .limit(500),
    supabase
      .from("enrollments")
      .select("course_id,status,progress_percent,enrolled_at")
      .neq("status", "cancelled")
      .limit(10000),
    supabase
      .from("invoices")
      .select("amount,currency,course_id")
      .eq("status", "paid")
      .gte("created_at", since)
      .limit(10000),
    supabase
      .from("app_settings")
      .select("default_currency")
      .eq("key", "main")
      .maybeSingle(),
  ]);
  if (site.error) return { error: site.error.message } as const;

  const s = site.data as SiteRpc;
  const currency: string = settings.data?.default_currency ?? "COP";

  // Rendimiento por curso: vistas del periodo + inscripciones (todas) + ingresos del periodo.
  const rows = new Map<string, CourseRow>();
  for (const c of (courses.data ?? []) as {
    id: string;
    title: string;
    slug: string | null;
  }[])
    rows.set(c.id, {
      id: c.id,
      title: c.title,
      slug: c.slug,
      views: 0,
      visits: 0,
      enrolled: 0,
      recent: 0,
      completed: 0,
      progress: 0,
      revenue: 0,
    });
  for (const v of s.courseViews) {
    const r = rows.get(v.courseId);
    if (r) Object.assign(r, { views: v.views, visits: v.visits });
  }
  for (const e of (enrollments.data ?? []) as {
    course_id: string;
    status: string;
    progress_percent: number | null;
    enrolled_at: string;
  }[]) {
    const r = rows.get(e.course_id);
    if (!r) continue;
    r.enrolled += 1;
    r.progress += e.progress_percent ?? 0;
    if (e.status === "completed") r.completed += 1;
    if (e.enrolled_at >= since) r.recent += 1;
  }
  let revenue = 0;
  for (const i of (invoices.data ?? []) as {
    amount: number;
    currency: string;
    course_id: string | null;
  }[]) {
    if (i.currency !== currency) continue;
    revenue += Number(i.amount);
    const r = i.course_id ? rows.get(i.course_id) : undefined;
    if (r) r.revenue += Number(i.amount);
  }
  const courseRows = [...rows.values()].sort(
    (a, b) =>
      b.views - a.views ||
      b.enrolled - a.enrolled ||
      a.title.localeCompare(b.title),
  );

  const titleBySlug = new Map(
    courseRows.filter((c) => c.slug).map((c) => [`/cursos/${c.slug}`, c.title]),
  );
  const pageName = (path: string) =>
    PAGE_NAMES[path] ??
    titleBySlug.get(path) ??
    (path.startsWith("/maestros/")
      ? "Perfil de maestro"
      : path.startsWith("/cursos/")
        ? "Curso"
        : path.startsWith("/programas/")
          ? "Programa especial"
          : path);
  const pages = s.topPages.map((p) => ({ ...p, label: pageName(p.pagePath) }));

  const enrolledTotal = courseRows.reduce((n, c) => n + c.enrolled, 0);
  const academic = {
    enrolled: enrolledTotal,
    completed: courseRows.reduce((n, c) => n + c.completed, 0),
    avgProgress: enrolledTotal
      ? Math.round(
          courseRows.reduce((n, c) => n + c.progress, 0) / enrolledTotal,
        )
      : 0,
  };

  const funnel = [
    { label: "Visitas", value: s.visits },
    { label: "Vieron un curso", value: s.courseVisits },
    { label: "Se registraron", value: s.registrations },
    { label: "Se inscribieron", value: s.enrollments },
    { label: "Pagaron", value: s.payments },
  ];

  return {
    site: s,
    currency,
    revenue,
    courses: courseRows,
    pages,
    academic,
    funnel,
    insights: insights(s, courseRows, pages),
  } as const;
}

export type SiteAnalytics = Exclude<
  Awaited<ReturnType<typeof loadSiteAnalytics>>,
  { error: string }
>;

export const hourLabel = (h: number) =>
  h === 0
    ? "12 a. m."
    : h < 12
      ? `${h} a. m.`
      : h === 12
        ? "12 p. m."
        : `${h - 12} p. m.`;
export const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
  });

/** Hallazgos escritos en palabras, solo cuando los datos los sostienen. */
function insights(
  s: SiteRpc,
  courses: CourseRow[],
  pages: { pagePath: string; visits: number }[],
) {
  const out: { title: string; body: string; hot: boolean }[] = [];
  const best = s.daily.reduce(
    (m, d) => (d.views > m.views ? d : m),
    s.daily[0] ?? { date: "", views: 0, visits: 0 },
  );
  if (best.views > 0 && s.views > 0) {
    const share = Math.round((best.views / s.views) * 100);
    out.push({
      title: `El ${dayLabel(best.date)} fue el mejor día`,
      body: `${best.views} páginas vistas en ${best.visits} visitas: el ${share} % del periodo.`,
      hot: true,
    });
  }
  const top = courses.find((c) => c.views > 0);
  if (top)
    out.push({
      title: `${top.title} es el curso más visto`,
      body: `${top.views} vistas y ${top.enrolled} ${top.enrolled === 1 ? "inscrito" : "inscritos"}. Es buen candidato para destacarlo en redes.`,
      hot: true,
    });
  const unseen = courses.filter((c) => c.views === 0);
  if (unseen.length && courses.length > 1)
    out.push({
      title:
        unseen.length === 1
          ? "1 curso no tuvo ninguna visita"
          : `${unseen.length} cursos no tuvieron ninguna visita`,
      body: `${unseen
        .slice(0, 3)
        .map((c) => c.title)
        .join(
          ", ",
        )}${unseen.length > 3 ? ` y ${unseen.length - 3} más` : ""}. Súbelos a la portada o compártelos.`,
      hot: false,
    });
  const recover = pages.find((p) => p.pagePath === "/recuperar")?.visits ?? 0;
  const login = pages.find((p) => p.pagePath === "/login")?.visits ?? 0;
  if (recover >= 5 && login && recover / login >= 0.3)
    out.push({
      title: `${recover} visitas buscaron recuperar la contraseña`,
      body: `Frente a ${login} que fueron a iniciar sesión. Vale la pena revisar si a la gente le cuesta entrar.`,
      hot: false,
    });
  const peak = s.hours.indexOf(Math.max(...s.hours));
  if (s.views > 0)
    out.push({
      title: `La hora con más visitas es ${hourLabel(peak)}`,
      body: "Un buen momento para publicar en redes.",
      hot: false,
    });
  return out;
}

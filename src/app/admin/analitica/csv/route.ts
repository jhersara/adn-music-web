import { NextResponse, type NextRequest } from "next/server";
import { adminOrNull } from "@/lib/admin/guard";
import { loadSiteAnalytics, parseDays } from "@/lib/admin/site-analytics";

const cell = (value: unknown) => {
  const v = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
};
const row = (values: unknown[]) => values.map(cell).join(",");

/** Exporta la analítica del periodo: resumen, cursos, días y páginas, en un solo CSV. */
export async function GET(request: NextRequest) {
  const admin = await adminOrNull();
  if (!admin) return new NextResponse("No autorizado.", { status: 401 });
  const days = parseDays(request.nextUrl.searchParams.get("dias"));
  const a = await loadSiteAnalytics(admin.supabase, days);
  if ("error" in a) return new NextResponse(a.error, { status: 400 });

  const lines = [
    row([`Analítica del sitio público · últimos ${days} días`]),
    "",
    row(["Indicador", "Valor"]),
    ...a.funnel.map((f) => row([f.label, f.value])),
    row(["Páginas vistas", a.site.views]),
    row([`Ingresos (${a.currency})`, a.revenue]),
    "",
    row([
      "Curso",
      "Vistas",
      "Visitas al curso",
      "Inscritos",
      "Nuevos en el periodo",
      "Terminados",
      "Avance promedio (%)",
      `Ingresos (${a.currency})`,
    ]),
    ...a.courses.map((c) =>
      row([
        c.title,
        c.views,
        c.visits,
        c.enrolled,
        c.recent,
        c.completed,
        c.enrolled ? Math.round(c.progress / c.enrolled) : 0,
        c.revenue,
      ]),
    ),
    "",
    row(["Fecha", "Páginas vistas", "Visitas"]),
    ...a.site.daily.map((d) => row([d.date, d.views, d.visits])),
    "",
    row(["Página", "Ruta", "Páginas vistas", "Visitas"]),
    ...a.pages.map((p) => row([p.label, p.pagePath, p.views, p.visits])),
  ];
  return new NextResponse(`﻿${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="analitica-${days}-dias.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

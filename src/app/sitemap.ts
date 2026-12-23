import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { getActiveCourses } from "@/lib/courses";
import { getPublicTeachers } from "@/lib/teachers-public";
import { SITE_URL } from "@/lib/seo";
import { LANDINGS } from "@/lib/landings";
import { GUIDES, GUIDES_UPDATED } from "@/lib/guides";

/**
 * Mapa del sitio para Google: páginas públicas, cada curso activo y cada maestro. Se rehace cada hora.
 * Solo lleva fecha lo que de verdad la tiene: si todo dice «cambió ahora», Google deja de creerle a las fechas.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const [courses, teachers] = await Promise.all([getActiveCourses(), getPublicTeachers()]);
  const page = (path: string, priority: number, changeFrequency: "daily" | "weekly" | "monthly" | "yearly") => ({
    url: `${SITE_URL}${path}`,
    changeFrequency,
    priority,
  });

  return [
    page("", 1, "weekly"),
    page("/clases", 0.9, "weekly"),
    ...LANDINGS.map((l) => page(`/clases/${l.slug}`, 0.9, "weekly")),
    page("/cursos", 0.9, "daily"),
    ...courses.filter((c) => c.slug && !c.is_demo).map((c) => page(`/cursos/${c.slug}`, 0.8, "weekly")),
    page("/maestros", 0.7, "weekly"),
    ...teachers.map((t) => page(`/maestros/${t.slug}`, 0.6, "monthly")),
    page("/programas/esposas-de-pastores", 0.7, "monthly"),
    ...["/guias", ...GUIDES.map((g) => `/guias/${g.slug}`), "/glosario"].map((path) => ({
      ...page(path, 0.6, "monthly"),
      lastModified: new Date(GUIDES_UPDATED),
    })),
    page("/privacidad", 0.2, "yearly"),
    page("/terminos", 0.2, "yearly"),
  ];
}

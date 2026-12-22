import { GUIDES } from "@/lib/guides";
import { cacheLife, cacheTag } from "next/cache";
import { getActiveCourses } from "@/lib/courses";
import { getPublicTeachers } from "@/lib/teachers-public";
import { HUB_FAQS, LANDINGS } from "@/lib/landings";
import { BUSINESS } from "@/lib/business";
import { SITE_URL } from "@/lib/seo";

/** Quita saltos de línea para que cada entrada quede en una sola línea de la lista. */
const line = (text: string | null | undefined) =>
  (text ?? "").replace(/\s+/g, " ").trim();

/**
 * /llms.txt: resumen del sitio en texto simple para asistentes de IA (ChatGPT, Gemini, Perplexity…),
 * según la propuesta de llmstxt.org. Se arma con los mismos datos que las páginas, así no se desactualiza.
 */
async function llmsText() {
  "use cache";
  cacheLife("hours");
  cacheTag("courses", "teachers");
  const [courses, teachers] = await Promise.all([
    getActiveCourses(),
    getPublicTeachers(),
  ]);

  const out = [
    "# ADN Music",
    "",
    "> Academia de música online en español: canto, técnica vocal, partituras e instrumentos con maestros reales, en vivo, 1 a 1 y cursos grabados, para estudiantes de cualquier país.",
    "",
    "ADN Music es una academia virtual de música con sede en Colombia. Las clases son en español y se toman desde cualquier país con un celular o computador con internet.",
    "",
    "## Clases por área",
    "",
    `- [Clases de música online](${SITE_URL}/clases): todas las áreas de la academia y cómo funcionan las clases.`,
    ...LANDINGS.map(
      (l) =>
        `- [${l.eyebrow}](${SITE_URL}/clases/${l.slug}): ${line(l.metaDescription)}`,
    ),
    "",
    "## Cursos",
    "",
    `- [Catálogo de cursos](${SITE_URL}/cursos): todos los cursos activos con sus modalidades y precios.`,
    ...courses
      .filter((c) => c.slug && !c.is_demo)
      .map(
        (c) =>
          `- [${line(c.title)}](${SITE_URL}/cursos/${c.slug})${c.short_description ? `: ${line(c.short_description)}` : ""}${c.enrollment_open ? "" : " (inscripciones pronto)"}`,
      ),
    "",
    "## Maestros",
    "",
    `- [Maestros de ADN Music](${SITE_URL}/maestros): quiénes enseñan en la academia.`,
    ...teachers.map(
      (t) =>
        `- [${line(t.name)}](${SITE_URL}/maestros/${t.slug}): ${line(t.specialty) || "Maestro de música"}`,
    ),
    "",
    "## Guías gratuitas",
    "",
    ...GUIDES.map((g) => `- [${g.title}](${SITE_URL}/guias/${g.slug}): ${line(g.metaDescription)}`),
    `- [Glosario musical](${SITE_URL}/glosario): términos de teoría, lectura y técnica vocal explicados en español.`,
    "",
    "## Programas",
    "",
    `- [Programa para esposas de pastores](${SITE_URL}/programas/esposas-de-pastores): formación musical con propósito: voz, lectura musical y confianza para servir.`,
    "",
    "## Preguntas frecuentes",
    "",
    ...HUB_FAQS.flatMap((f) => [`### ${f.q}`, "", line(f.a), ""]),
    "## Contacto y legal",
    "",
    ...(BUSINESS.whatsapp
      ? [`- WhatsApp: https://wa.me/${BUSINESS.whatsapp}`]
      : []),
    ...(BUSINESS.email ? [`- Correo: ${BUSINESS.email}`] : []),
    ...BUSINESS.socials.map((s) => `- ${s.name}: ${s.url}`),
    `- [Política de privacidad](${SITE_URL}/privacidad)`,
    `- [Términos y condiciones](${SITE_URL}/terminos)`,
    "",
  ];
  return out.join("\n");
}

export async function GET() {
  return new Response(await llmsText(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

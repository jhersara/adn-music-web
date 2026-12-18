/** Estados de un curso y su texto para mostrar (sirve en servidor y en cliente). */
export const COURSE_STATUS: Record<string, { label: string; tone: "success" | "neutral" | "brand" | "danger"; help: string }> = {
  draft: { label: "Borrador", tone: "neutral", help: "Solo tú lo ves. Complétalo y envíalo a revisión cuando esté listo." },
  pending_review: { label: "En revisión", tone: "brand", help: "La academia está revisando tu curso. Te avisamos aquí cuando haya respuesta." },
  changes_requested: { label: "Cambios pedidos", tone: "danger", help: "La academia te pidió algunos cambios. Corrígelos y vuelve a enviarlo." },
  active: { label: "Publicado", tone: "success", help: "Está en el catálogo y se puede comprar." },
  inactive: { label: "Oculto", tone: "neutral", help: "No aparece en el catálogo." },
};
export const statusOf = (s: string) => COURSE_STATUS[s] ?? { label: s, tone: "neutral" as const, help: "" };

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { isAllowedPhoto, SECTION_DEFAULTS } from "@/lib/home-sections";

/** Instrumento del catálogo (círculos de /cursos). Se gestiona en el panel: Cursos → Instrumentos. */
export type Instrument = {
  id: string;
  slug: string;
  name: string;
  photo_url: string | null;
  /** Categoría antigua del curso con la que se relaciona (solo los 6 de siempre). */
  category: string | null;
  sort_order: number;
  visible: boolean;
};

export const INSTRUMENT_FIELDS = "id,slug,name,photo_url,category,sort_order,visible";

const L = SECTION_DEFAULTS.learn.cards;
/** Si la tabla no responde, la web sigue con los instrumentos de siempre. */
export const DEFAULT_INSTRUMENTS: Instrument[] = [
  { slug: "canto", name: "Canto", category: "voice", photo_url: L[0].photo },
  { slug: "tecnica-vocal", name: "Técnica vocal", category: "vocal_technique", photo_url: L[1].photo },
  { slug: "piano", name: "Piano", category: "piano", photo_url: L[2].photo },
  { slug: "guitarra", name: "Guitarra", category: "guitar", photo_url: L[3].photo },
  { slug: "partituras", name: "Partituras", category: "sheet_music", photo_url: L[4].photo },
  { slug: "teoria", name: "Teoría musical", category: "theory", photo_url: L[5].photo },
].map((i, n) => ({ ...i, id: i.slug, sort_order: (n + 1) * 10, visible: true }));

/** Instrumentos visibles, en orden. Cacheado; se invalida con la etiqueta "instruments". */
export async function getInstruments(): Promise<Instrument[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("instruments");
  const { data, error } = await createPublicClient()
    .from("instruments")
    .select(INSTRUMENT_FIELDS)
    .eq("visible", true)
    .order("sort_order")
    .order("name");
  if (error) {
    console.error("[instrumentos] no se pudieron cargar", error.message);
    return DEFAULT_INSTRUMENTS;
  }
  return (data ?? []) as Instrument[];
}

/** Foto del instrumento, solo si viene de un sitio permitido. */
export const instrumentPhoto = (i: Instrument | undefined) => (i?.photo_url && isAllowedPhoto(i.photo_url) ? i.photo_url : null);

/**
 * El instrumento de un curso: primero por `courses.instrument` (el slug que se elige en el panel);
 * si no tiene, por su categoría (los cursos de antes solo tenían categoría).
 */
export function instrumentOf(course: { instrument: string | null; category: string }, list: Instrument[]) {
  if (course.instrument) {
    const bySlug = list.find((i) => i.slug === course.instrument);
    if (bySlug) return bySlug;
  }
  if (course.category === "other") return undefined;
  return list.find((i) => i.category === course.category);
}

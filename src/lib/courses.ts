import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { type Instrument, instrumentOf } from "@/lib/instruments";

export type Course = {
  id: string;
  title: string;
  slug: string | null;
  short_description: string | null;
  description: string;
  price: number;
  compare_at_price: number | null;
  currency: string;
  image_url: string | null;
  duration: string | null;
  category: string;
  instrument: string | null;
  level: string;
  mode: string;
  lessons_count: number;
  featured: boolean;
};

const FIELDS =
  "id,title,slug,short_description,description,price,compare_at_price,currency,image_url,duration,category,instrument,level,mode,lessons_count,featured";

/** Instrumentos: slug de la URL (en español) → categoría en la base de datos. */
export const INSTRUMENTS = [
  { slug: "canto", label: "Canto", category: "voice" },
  { slug: "tecnica-vocal", label: "Técnica vocal", category: "vocal_technique" },
  { slug: "piano", label: "Piano", category: "piano" },
  { slug: "guitarra", label: "Guitarra", category: "guitar" },
  { slug: "partituras", label: "Partituras", category: "sheet_music" },
  { slug: "teoria", label: "Teoría musical", category: "theory" },
] as const;

export const MODES = [
  { slug: "en-vivo", label: "En vivo", value: "live" },
  { slug: "grabado", label: "Grabado", value: "recorded" },
  { slug: "mixto", label: "Mixto", value: "hybrid" },
] as const;

export const LEVELS = [
  { slug: "principiante", label: "Principiante", value: "beginner" },
  { slug: "intermedio", label: "Intermedio", value: "intermediate" },
  { slug: "avanzado", label: "Avanzado", value: "advanced" },
] as const;

export const labelFor = {
  category: (v: string) => INSTRUMENTS.find((i) => i.category === v)?.label ?? "Otro",
  mode: (v: string) => MODES.find((m) => m.value === v)?.label ?? v,
  level: (v: string) => (v === "all" ? "Todos los niveles" : (LEVELS.find((l) => l.value === v)?.label ?? v)),
};

/** Todos los cursos activos. Cacheado unos minutos; se invalida con la etiqueta "courses". */
export async function getActiveCourses(): Promise<Course[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("courses");
  const { data, error } = await createPublicClient()
    .from("courses")
    .select(FIELDS)
    .eq("status", "active")
    .order("featured", { ascending: false })
    .order("sort_order")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudo cargar el catálogo: ${error.message}`);
  return (data ?? []) as Course[];
}

export async function getCourseBySlug(slug: string): Promise<Course | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("courses", `course:${slug}`);
  const { data, error } = await createPublicClient()
    .from("courses")
    .select(FIELDS)
    .eq("status", "active")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar el curso: ${error.message}`);
  return data as Course | null;
}

/** Los enlaces de la web anterior usaban el id del curso: con él se encuentra la dirección nueva. */
export async function getCourseSlugById(id: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("courses");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const { data } = await createPublicClient().from("courses").select("slug").eq("status", "active").eq("id", id).maybeSingle();
  return (data?.slug as string | null | undefined) ?? null;
}

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export type CatalogFilters = { instrumento?: string; modo?: string; nivel?: string; q?: string };

/** Nombre del instrumento de un curso (el del panel; si no tiene, el de su categoría). */
export const courseLabel = (c: Course, instruments: Instrument[]) => instrumentOf(c, instruments)?.name ?? labelFor.category(c.category);

export function filterCourses(courses: Course[], f: CatalogFilters, instruments: Instrument[]) {
  const mode = MODES.find((m) => m.slug === f.modo)?.value;
  const level = LEVELS.find((l) => l.slug === f.nivel)?.value;
  const q = f.q ? normalize(f.q.trim()).slice(0, 80) : "";
  return courses.filter(
    (c) =>
      (!f.instrumento || instrumentOf(c, instruments)?.slug === f.instrumento) &&
      (!mode || c.mode === mode) &&
      (!level || c.level === level || c.level === "all") &&
      (!q || normalize(`${c.title} ${c.short_description ?? ""} ${courseLabel(c, instruments)}`).includes(q)),
  );
}

export function formatPrice(value: number, currency: string) {
  if (value === 0) return "Gratis";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" ? 0 : 2,
  }).format(value);
}

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { type Instrument, instrumentOf } from "@/lib/instruments";
import { ALL_ENABLED, type CourseOffer, type EnabledModalities, MODALITIES, OFFER_FIELDS, offersOf } from "@/lib/modalities";

export type Course = CourseOffer & {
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
  is_demo: boolean;
  /** false = se ve en la web con "Inscripciones pronto" y nadie puede inscribirse todavía. */
  enrollment_open: boolean;
  teacher_id: string | null;
};

export const COURSE_FIELDS = `id,title,slug,short_description,description,price,compare_at_price,currency,image_url,duration,category,instrument,level,mode,lessons_count,featured,is_demo,enrollment_open,teacher_id,${OFFER_FIELDS}`;
const FIELDS = COURSE_FIELDS;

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

/**
 * Cursos activos que se muestran en la web pública. Los de demostración (is_demo) quedan fuera:
 * tienen precios de ejemplo y Google o las IA los tomarían como oferta real. Su página sigue
 * abriendo con el enlace directo (sin entrar a Google). Cacheado unos minutos; etiqueta "courses".
 */
export async function getActiveCourses(): Promise<Course[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("courses");
  const { data, error } = await createPublicClient()
    .from("courses")
    .select(FIELDS)
    .eq("status", "active")
    .eq("is_demo", false)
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

export type OutlineLesson = { n: number; title: string; minutes: number; preview: boolean };
export type OutlineModule = { id: string; title: string; lessons: OutlineLesson[] };

/** Temario público de un curso: módulos y títulos de lecciones publicadas (sin su contenido). */
export async function getCourseOutline(courseId: string): Promise<OutlineModule[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("courses", `outline:${courseId}`);
  const { data } = await createPublicClient().rpc("course_outline", { p_course_id: courseId });
  const modules: OutlineModule[] = [];
  let n = 0;
  for (const r of (data ?? []) as { module_id: string; module_title: string; lesson_title: string | null; duration_minutes: number; is_preview: boolean }[]) {
    let m = modules.find((x) => x.id === r.module_id);
    if (!m) modules.push((m = { id: r.module_id, title: r.module_title, lessons: [] }));
    if (r.lesson_title) m.lessons.push({ n: ++n, title: r.lesson_title, minutes: r.duration_minutes, preview: r.is_preview });
  }
  return modules;
}

/** Modalidades encendidas en Ajustes. Se invalida con la etiqueta "modalities". */
export async function getEnabledModalities(): Promise<EnabledModalities> {
  "use cache";
  cacheLife("minutes");
  cacheTag("modalities");
  const { data, error } = await createPublicClient().rpc("enabled_modalities");
  const row = (data as { recorded: boolean; private: boolean; group: boolean }[] | null)?.[0];
  if (error || !row) return ALL_ENABLED;
  return { recorded: row.recorded, private: row.private, group: row.group };
}

/** Texto corto de las modalidades de un curso, por ejemplo "Pregrabado · 1 a 1". */
export const modalityLine = (c: Course, enabled: EnabledModalities) =>
  offersOf(c, enabled)
    .map((o) => o.label)
    .join(" · ");

/** Precio que se muestra en tarjetas: el más bajo de lo que se ofrece ("Desde" si hay varios distintos). */
export function priceLabel(c: Course, enabled: EnabledModalities) {
  const prices = offersOf(c, enabled).map((o) => o.price);
  if (!prices.length) return { text: formatPrice(c.price, c.currency), from: false, lowest: Number(c.price) };
  const lowest = Math.min(...prices);
  return { text: formatPrice(lowest, c.currency), from: new Set(prices).size > 1, lowest };
}

export type CatalogFilters = { instrumento?: string; modo?: string; nivel?: string; q?: string };

/** Nombre del instrumento de un curso (el del panel; si no tiene, el de su categoría). */
export const courseLabel = (c: Course, instruments: Instrument[]) => instrumentOf(c, instruments)?.name ?? labelFor.category(c.category);

export function filterCourses(courses: Course[], f: CatalogFilters, instruments: Instrument[], enabled: EnabledModalities = ALL_ENABLED) {
  const mode = MODALITIES.find((m) => m.slug === f.modo && enabled[m.key])?.key;
  const level = LEVELS.find((l) => l.slug === f.nivel)?.value;
  const q = f.q ? normalize(f.q.trim()).slice(0, 80) : "";
  return courses.filter(
    (c) =>
      (!f.instrumento || instrumentOf(c, instruments)?.slug === f.instrumento) &&
      (!mode || offersOf(c, enabled).some((o) => o.key === mode)) &&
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

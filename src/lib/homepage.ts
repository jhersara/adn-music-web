import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { internalPath } from "@/lib/safe-next";
import { readSections, type HomeSections } from "@/lib/home-sections";

export type HomeConfig = {
  hero_title: string;
  hero_subtitle: string;
  hero_cta_label: string;
  hero_cta_url: string;
  benefits_title: string;
  benefits_body: string;
  meta_title: string;
  meta_description: string;
  show_announcement_bar: boolean;
  show_featured_courses: boolean;
  show_benefits: boolean;
  show_how_it_works: boolean;
  show_teachers: boolean;
  show_special_programs: boolean;
  show_final_cta: boolean;
};

export type PublicAnnouncement = { id: string; title: string; body: string; link_label: string | null; link_url: string | null };

/** Valores de respaldo si la base no responde: el sitio nunca queda en blanco. */
export const HOME_DEFAULTS: HomeConfig = {
  hero_title: "Encuentra tu voz. Haz música a tu manera.",
  hero_subtitle: "Canto, técnica vocal, partituras e instrumentos con maestros que te acompañan paso a paso, en vivo y a tu ritmo.",
  hero_cta_label: "Explorar cursos",
  hero_cta_url: "/cursos",
  benefits_title: "Tu voz también es un instrumento",
  benefits_body: "Todo lo que necesitas para practicar con intención y disfrutar el proceso.",
  meta_title: "ADN Music | Academia de música online",
  meta_description:
    "Aprende canto, técnica vocal, partituras e instrumentos con maestros reales: clases en vivo, 1 a 1 y cursos grabados.",
  show_announcement_bar: true,
  show_featured_courses: true,
  show_benefits: true,
  show_how_it_works: true,
  show_teachers: true,
  show_special_programs: true,
  show_final_cta: true,
};

/** Configuración del inicio que edita el panel (Sitio web). Se invalida con la etiqueta "homepage". */
export async function getHomepage(): Promise<{ config: HomeConfig; sections: HomeSections; announcements: PublicAnnouncement[] }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("homepage");
  const supabase = createPublicClient();
  const [home, extra, ann] = await Promise.all([
    supabase.from("homepage_configs").select(Object.keys(HOME_DEFAULTS).join(",")).eq("key", "main").maybeSingle(),
    // Aparte: si la columna aún no existe, el resto del inicio sigue funcionando con los valores por defecto.
    supabase.from("homepage_configs").select("sections").eq("key", "main").maybeSingle<{ sections: unknown }>(),
    // RLS ya filtra los anuncios activos y dentro de sus fechas.
    supabase.from("announcements").select("id,title,body,link_label,link_url").order("sort_order").order("created_at", { ascending: false }).limit(1),
  ]);
  return {
    config: { ...HOME_DEFAULTS, ...((home.data as Partial<HomeConfig> | null) ?? {}) },
    sections: readSections(extra.error ? null : extra.data?.sections),
    announcements: (ann.data ?? []) as PublicAnnouncement[],
  };
}

/** Enlaces que vienen de la base: solo rutas internas o https. */
export function safeHref(url: string | null | undefined, fallback = "/cursos") {
  if (!url) return fallback;
  if (/^https:\/\//.test(url)) return url;
  return internalPath(url) ?? fallback;
}

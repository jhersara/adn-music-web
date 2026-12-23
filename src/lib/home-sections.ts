/**
 * Contenido editable de las secciones nuevas del inicio (tarjetas de áreas, formas de aprender,
 * maestros y programas). Se guarda como JSON en homepage_configs.sections y se edita en
 * Panel → Sitio web. Si falta algo, se usan estos valores por defecto.
 */

import { internalPath } from "@/lib/safe-next";

const STORAGE_HOST = "qudiuffkkwtgbvykgfmz.supabase.co";
const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

export type LearnCard = { visible: boolean; name: string; note: string; photo: string; href: string };
export type PlanMode = "recorded" | "live" | "none";
export type PlanCard = {
  visible: boolean;
  featured: boolean;
  name: string;
  body: string;
  /** Una ventaja por línea. */
  points: string;
  /** Vacío: se calcula con los cursos del tipo `mode`. */
  price: string;
  per: string;
  mode: PlanMode;
  photo: string;
  href: string;
  cta: string;
};
export type ProgramItem = { visible: boolean; kicker: string; title: string; body: string; photo: string; href: string; cta: string };
type Heading = { eyebrow: string; title: string; body: string };

export type HomeSections = {
  show_learn: boolean;
  show_plans: boolean;
  learn: Heading & { cards: LearnCard[] };
  courses: Heading;
  plans: Heading & { cards: PlanCard[] };
  teachers: Heading;
  programs: Heading & { items: ProgramItem[] };
};

export const SECTION_DEFAULTS: HomeSections = {
  show_learn: true,
  show_plans: true,
  learn: {
    eyebrow: "Lo que puedes aprender",
    title: "Elige por dónde empezar.",
    body: "Desliza para ver todas las áreas. Cada una tiene cursos para empezar desde cero o seguir avanzando.",
    cards: [
      { visible: true, name: "Canto", note: "Encuentra tu voz y cuídala", photo: u("photo-1565145368739-29e5a81be478"), href: "/clases/canto" },
      // Las tarjetas se guardan por posición: esta queda apagada porque técnica vocal ya hace parte de canto.
      { visible: false, name: "Técnica vocal", note: "Respiración, afinación y resistencia", photo: u("photo-1453738773917-9c3eff1db985"), href: "/clases/canto" },
      { visible: true, name: "Piano", note: "Desde cero hasta acompañar", photo: u("photo-1552422535-c45813c61732"), href: "/clases/piano" },
      { visible: true, name: "Guitarra", note: "Acordes, ritmo y repertorio", photo: u("photo-1510915361894-db8b60106cb1"), href: "/clases/guitarra" },
      { visible: true, name: "Partituras", note: "Lee música con seguridad", photo: u("photo-1507838153414-b4b713384a76"), href: "/clases/partituras" },
      { visible: true, name: "Teoría musical", note: "Entiende lo que tocas", photo: u("photo-1591025810539-a321000cda85"), href: "/clases/teoria-musical" },
    ],
  },
  courses: { eyebrow: "Cursos", title: "Empieza por aquí.", body: "" },
  plans: {
    eyebrow: "Formas de aprender",
    title: "Aprende a tu manera.",
    body: "Paga con PSE, Nequi, tarjeta o botón Bancolombia. El precio exacto está en cada curso.",
    cards: [
      {
        visible: true,
        featured: false,
        name: "Cursos grabados",
        body: "Lecciones en video para avanzar a tu ritmo.",
        points: "Videos y material de apoyo\nPractica cuando quieras\nCertificado al terminar",
        price: "",
        per: "",
        mode: "recorded",
        photo: u("photo-1593697972672-b1c1902219e4"),
        href: "/cursos?modo=grabado",
        cta: "Ver cursos grabados",
      },
      {
        visible: true,
        featured: true,
        name: "En vivo grupal",
        body: "Clases con tu maestro y tu grupo, dentro de la plataforma.",
        points: "Clases en vivo cada semana\nTareas con retroalimentación\nTu aula y tu calendario en el panel",
        price: "",
        per: "",
        mode: "live",
        photo: u("photo-1522863602463-afebb8886ab2"),
        href: "/cursos?modo=en-vivo",
        cta: "Ver clases en vivo",
      },
      {
        visible: true,
        featured: false,
        name: "Clases 1 a 1",
        body: "Una ruta solo para ti, en el horario que acuerdes.",
        points: "Plan de estudio personal\nHorario flexible\nSeguimiento después de cada clase",
        price: "A tu medida",
        per: "",
        mode: "none",
        photo: u("photo-1552422530-9b41dc72286b"),
        href: "",
        cta: "Pedir información",
      },
    ],
  },
  teachers: {
    eyebrow: "Conoce a tu maestro",
    title: "Maestros que escuchan antes de enseñar.",
    body: "El acompañamiento correcto puede cambiar la forma en la que vives tu instrumento.",
  },
  programs: {
    eyebrow: "Programas especiales",
    title: "Rutas para cada etapa.",
    body: "",
    items: [
      {
        visible: true,
        kicker: "Niños",
        title: "Clases para niños",
        body: "Primeros pasos musicales con actividades cercanas, creativas y adaptadas a su edad.",
        photo: u("photo-1696522732406-065ef560da8c"),
        href: "/clases/ninos",
        cta: "Conocer esta ruta",
      },
      {
        visible: true,
        kicker: "Ministerio",
        title: "Programa para esposas de pastores",
        body: "Formación musical para la voz y el servicio, ajustada a los tiempos de cada comunidad.",
        photo: u("photo-1548795835-264877304664"),
        href: "/programas/esposas-de-pastores",
        cta: "Solicitar información",
      },
    ],
  },
};

/** Fotos permitidas: las que se suben al Storage de la academia y las de apoyo de Unsplash. */
export function isAllowedPhoto(url: string) {
  try {
    const { protocol, hostname, pathname } = new URL(url);
    if (protocol !== "https:") return false;
    if (hostname === STORAGE_HOST) return pathname.startsWith("/storage/v1/object/public/");
    return hostname === "images.unsplash.com" && pathname.startsWith("/photo-");
  } catch {
    return false;
  }
}

/** Enlaces: rutas internas (/cursos) o https. Vacío se permite (la tarjeta usa su enlace por defecto). */
export const isAllowedLink = (v: string) => v === "" || internalPath(v) !== null || /^https:\/\/[^\s]+$/.test(v);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Mezcla lo guardado con los valores por defecto, campo por campo y respetando los tipos. */
function mergeShape<T>(base: T, raw: unknown): T {
  if (Array.isArray(base)) {
    const list = Array.isArray(raw) ? raw : [];
    return base.map((item, i) => mergeShape(item, list[i])) as T;
  }
  if (isObj(base)) {
    const src = isObj(raw) ? raw : {};
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, mergeShape(v, src[k])])) as T;
  }
  if (typeof base === "boolean") return (typeof raw === "boolean" ? raw : base) as T;
  if (typeof base === "string") return (typeof raw === "string" ? raw : base) as T;
  return base;
}

export function readSections(raw: unknown): HomeSections {
  const s = mergeShape(SECTION_DEFAULTS, raw);
  // Una foto que no sea de un sitio permitido vuelve a la de por defecto.
  s.learn.cards.forEach((c, i) => {
    if (!isAllowedPhoto(c.photo)) c.photo = SECTION_DEFAULTS.learn.cards[i].photo;
  });
  s.plans.cards.forEach((c, i) => {
    if (!isAllowedPhoto(c.photo)) c.photo = SECTION_DEFAULTS.plans.cards[i].photo;
    if (!["recorded", "live", "none"].includes(c.mode)) c.mode = SECTION_DEFAULTS.plans.cards[i].mode;
  });
  s.programs.items.forEach((p, i) => {
    if (!isAllowedPhoto(p.photo)) p.photo = SECTION_DEFAULTS.programs.items[i].photo;
  });
  return s;
}

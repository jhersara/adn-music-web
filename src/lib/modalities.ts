/** Las 3 formas de tomar un curso. Se usan en el panel, el catálogo y la página del curso. */
export const MODALITIES = [
  {
    key: "recorded",
    slug: "pregrabado",
    label: "Pregrabado",
    title: "Curso pregrabado",
    blurb: "Ves las clases grabadas desde tu panel, cuando quieras y a tu ritmo.",
    points: "Videos y material de apoyo\nPractica cuando quieras\nCertificado al terminar",
  },
  {
    key: "private",
    slug: "1-a-1",
    label: "1 a 1",
    title: "Clases 1 a 1",
    blurb: "Clases en vivo solo para ti, con tu maestro.",
    points: "Plan de estudio personal\nHorario flexible\nSeguimiento después de cada clase",
  },
  {
    key: "group",
    slug: "grupal",
    label: "Grupal en vivo",
    title: "Clases grupales en vivo",
    blurb: "Clases en vivo con tu maestro y otros estudiantes.",
    points: "Clases en vivo cada semana\nTareas con retroalimentación\nTu aula y tu calendario en el panel",
  },
] as const;

export type ModalityKey = (typeof MODALITIES)[number]["key"];
export type EnabledModalities = Record<ModalityKey, boolean>;
export const ALL_ENABLED: EnabledModalities = { recorded: true, private: true, group: true };

/** Campos de oferta de un curso (columnas de la tabla courses). */
export type CourseOffer = {
  offers_recorded: boolean;
  price_recorded: number | null;
  list_price_recorded: number | null;
  note_recorded: string | null;
  points_recorded: string | null;
  offers_private: boolean;
  price_private: number | null;
  list_price_private: number | null;
  note_private: string | null;
  points_private: string | null;
  offers_group: boolean;
  price_group: number | null;
  list_price_group: number | null;
  note_group: string | null;
  points_group: string | null;
  recommended_modality: ModalityKey | null;
};

export const OFFER_FIELDS =
  "offers_recorded,price_recorded,list_price_recorded,note_recorded,points_recorded,offers_private,price_private,list_price_private,note_private,points_private,offers_group,price_group,list_price_group,note_group,points_group,recommended_modality";

export type Offer = (typeof MODALITIES)[number] & {
  price: number;
  /** Precio normal: sale tachado cuando es mayor que el precio (o cuando la modalidad es gratis). */
  listPrice: number | null;
  note: string | null;
  benefits: string[];
  recommended: boolean;
};

const lines = (v: string | null | undefined) =>
  (v ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

/** Modalidades que este curso ofrece y que están activas en la web, en orden. */
export function offersOf(c: CourseOffer, enabled: EnabledModalities): Offer[] {
  const list = MODALITIES.filter((m) => enabled[m.key] && c[`offers_${m.key}`] && c[`price_${m.key}`] != null);
  const featured =
    list.find((m) => m.key === c.recommended_modality)?.key ?? (list.length > 1 ? (list.find((m) => m.key === "group") ?? list[0]).key : null);
  return list.map((m) => {
    const price = Number(c[`price_${m.key}`]);
    const list_ = c[`list_price_${m.key}`] == null ? null : Number(c[`list_price_${m.key}`]);
    const benefits = lines(c[`points_${m.key}`]);
    return {
      ...m,
      price,
      listPrice: list_ != null && list_ > price ? list_ : null,
      note: c[`note_${m.key}`],
      benefits: benefits.length ? benefits : lines(m.points),
      recommended: m.key === featured,
    };
  });
}

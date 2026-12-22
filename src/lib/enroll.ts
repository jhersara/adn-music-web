import { BUSINESS, INSTAGRAM_CHAT } from "@/lib/business";
import type { ModalityKey, Offer } from "@/lib/modalities";
import { type PlanMode, SECTION_DEFAULTS } from "@/lib/home-sections";

/** Cómo se inscribe el estudiante (ya con sesión) en una modalidad. */
export type BuyMode =
  | { kind: "free" }
  /** Pago único (cursos pregrabados). */
  | { kind: "checkout" }
  /** Suscripción mensual (clases 1 a 1 y grupales). */
  | { kind: "subscription" }
  | { kind: "contact"; whatsapp: string | null; email: string | null; instagram: string | null };

/** Página de pago de una modalidad. Es también el destino al volver de crear la cuenta o iniciar sesión. */
export const enrollHref = (slug: string, modality: ModalityKey) => `/cursos/${slug}/inscripcion?modalidad=${modality}`;

export function buyMode(offer: Offer): BuyMode {
  if (offer.price === 0) return { kind: "free" };
  if (BUSINESS.paymentsEnabled) return { kind: offer.key === "recorded" ? "checkout" : "subscription" };
  return { kind: "contact", whatsapp: BUSINESS.whatsapp || null, email: BUSINESS.email || null, instagram: INSTAGRAM_CHAT?.href ?? null };
}

/** Fotos de cada modalidad: las de las tarjetas "Aprende a tu manera" del inicio (se cambian en Sitio web). */
export function modalityPhotos(cards: { mode: PlanMode; photo: string }[]): Record<ModalityKey, string> {
  const pick = (mode: PlanMode, i: number) => cards.find((c) => c.mode === mode)?.photo || SECTION_DEFAULTS.plans.cards[i].photo;
  return { recorded: pick("recorded", 0), group: pick("live", 1), private: pick("none", 2) };
}

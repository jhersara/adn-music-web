/**
 * Datos de contacto y de identificación de quien opera ADN Music.
 * Se llenan en .env.local (y en Vercel). Son datos públicos: la ley de comercio electrónico
 * (Ley 1480 de 2011, art. 50) y la de datos personales (Ley 1581 de 2012) exigen mostrarlos.
 */
const v = (value: string | undefined) => value?.trim() ?? "";

export const BUSINESS = {
  brand: "ADN Music",
  /** Nombre completo de la persona natural o razón social que responde por la plataforma. */
  holder: v(process.env.NEXT_PUBLIC_LEGAL_HOLDER),
  /** Cédula (persona natural) o NIT. */
  holderId: v(process.env.NEXT_PUBLIC_LEGAL_ID),
  address: v(process.env.NEXT_PUBLIC_LEGAL_ADDRESS),
  city: v(process.env.NEXT_PUBLIC_LEGAL_CITY),
  email: v(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  /** Solo dígitos con indicativo, por ejemplo 573001234567. */
  whatsapp: v(process.env.NEXT_PUBLIC_WHATSAPP).replace(/\D/g, ""),
  /** Mientras sea distinto de "true", los cursos pagos se inscriben por WhatsApp. */
  paymentsEnabled: process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true",
} as const;

/** Muestra el dato o un aviso visible de que falta, para no publicar páginas legales incompletas sin notarlo. */
export const orPending = (value: string, label: string) => value || `[${label} por completar]`;

export function whatsappLink(text: string) {
  if (!BUSINESS.whatsapp) return null;
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`;
}

/** Fecha de la última actualización de los documentos legales. Cámbiala cada vez que los edites. */
export const LEGAL_UPDATED = "17 de diciembre de 2026";

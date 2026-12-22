/**
 * Datos de contacto y de identificación de quien opera ADN Music.
 * Se llenan en .env.local (y en Vercel). Son datos públicos: la ley de comercio electrónico
 * (Ley 1480 de 2011, art. 50) y la de datos personales (Ley 1581 de 2012) exigen mostrarlos.
 */
const v = (value: string | undefined) => value?.trim() ?? "";
/** Solo direcciones https válidas; cualquier otra cosa se ignora. */
const httpsUrl = (value: string | undefined) => {
  try {
    const url = new URL(v(value));
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
};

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
  /** Perfiles oficiales de la academia (dirección completa con https://). Se muestran en el pie y conectan la marca en Google. */
  socials: [
    { name: "Instagram", url: httpsUrl(process.env.NEXT_PUBLIC_INSTAGRAM_URL) },
    { name: "Facebook", url: httpsUrl(process.env.NEXT_PUBLIC_FACEBOOK_URL) },
    { name: "YouTube", url: httpsUrl(process.env.NEXT_PUBLIC_YOUTUBE_URL) },
    { name: "TikTok", url: httpsUrl(process.env.NEXT_PUBLIC_TIKTOK_URL) },
  ].filter((s): s is { name: string; url: string } => Boolean(s.url)),
  /** Mientras sea distinto de "true", los cursos pagos se inscriben por WhatsApp. */
  paymentsEnabled: process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true",
} as const;

export function whatsappLink(text: string) {
  if (!BUSINESS.whatsapp) return null;
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`;
}

/** Chat directo del Instagram de la academia (https://ig.me/m/<usuario>), o null si no está configurado. */
export const INSTAGRAM_CHAT = (() => {
  const url = BUSINESS.socials.find((s) => s.name === "Instagram")?.url;
  const user = url && new URL(url).pathname.split("/").filter(Boolean)[0];
  return user && /^[\w.]{1,30}$/.test(user) ? { user, href: `https://ig.me/m/${user}` } : null;
})();

/** Cómo escribirle a la academia: WhatsApp, correo o Instagram, lo primero que esté configurado. */
export function contactLink(text: string, subject = "Información de ADN Music") {
  const whatsapp = whatsappLink(text);
  if (whatsapp) return { kind: "whatsapp" as const, label: "Escríbenos por WhatsApp", href: whatsapp };
  if (BUSINESS.email)
    return {
      kind: "email" as const,
      label: "Escríbenos por correo",
      href: `mailto:${BUSINESS.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
    };
  if (INSTAGRAM_CHAT) return { kind: "instagram" as const, label: "Escríbenos por Instagram", href: INSTAGRAM_CHAT.href };
  return null;
}

/** Fecha de la última actualización de los documentos legales. Cámbiala cada vez que los edites. */
export const LEGAL_UPDATED = "17 de diciembre de 2026";

import type { Metadata } from "next";
import { BUSINESS } from "@/lib/business";

/** Dirección pública del sitio, sin barra final. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://adnmusicacademy.com").replace(/\/+$/, "");

/** Rutas privadas o de cuenta: no tienen nada que buscar en Google. */
export const PRIVATE_PATHS = [
  "/admin",
  "/panel",
  "/docente",
  "/dashboard",
  "/cuenta",
  "/auth",
  "/pago",
  "/propuesta",
  "/login",
  "/registro",
  "/recuperar",
  "/restablecer",
  // Salas de clase y de reunión, y los enlaces de invitados: son privados y además llevan noindex.
  "/aula",
  "/reunion",
  "/r/",
];

/**
 * Datos de Open Graph comunes. Next.js reemplaza el bloque openGraph completo cuando una página
 * define el suyo, así que cada página los repite con este ayudante para no perder la marca.
 */
export function openGraph(og: NonNullable<Metadata["openGraph"]> = {}): Metadata["openGraph"] {
  return { type: "website", locale: "es_LA", alternateLocale: ["es_CO", "es_MX", "es_AR", "es_ES"], siteName: "ADN Music", images: [SHARE_IMAGE], ...og };
}

/**
 * Dirección principal de la página y aviso de idioma (hreflang): la página es para
 * cualquier persona que hable español, en cualquier país, no solo en Colombia.
 */
export function alternates(path: string): Metadata["alternates"] {
  return { canonical: path, languages: { es: path, "x-default": path } };
}

/** Países de habla hispana (y con mucha población hispana) a los que va dirigida la academia. */
const SPANISH_SPEAKING = [
  "Colombia", "México", "Argentina", "Chile", "Perú", "Ecuador", "Venezuela", "Bolivia", "Paraguay", "Uruguay",
  "Costa Rica", "Panamá", "Guatemala", "Honduras", "El Salvador", "Nicaragua", "República Dominicana", "Puerto Rico",
  "Cuba", "España", "Estados Unidos",
];

/**
 * Imagen que aparece al compartir un enlace en WhatsApp, Facebook o X (public/share/<nombre>.jpg, 1200×630).
 * WhatsApp guarda la imagen por su dirección: si cambias el diseño, cambia también el nombre del archivo.
 */
export function shareImage(name: string, alt: string) {
  return { url: `/share/${name}.jpg`, width: 1200, height: 630, type: "image/jpeg", alt };
}
const SHARE_IMAGE = shareImage("inicio", "ADN Music, academia de música online: Encuentra tu voz. Haz música a tu manera.");

/** Escapa el JSON para meterlo dentro de <script> sin que un texto pueda cerrarlo. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

/** La academia, para el panel de información de Google. */
export function organizationLd() {
  const sameAs = BUSINESS.socials.map((s) => s.url);
  const contact = BUSINESS.email || BUSINESS.whatsapp;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": `${SITE_URL}/#organizacion`,
        name: "ADN Music",
        alternateName: "ADN Music Academy",
        url: SITE_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
        image: `${SITE_URL}/share/inicio.jpg`,
        description:
          "Academia de música online en español: canto, técnica vocal, partituras e instrumentos con maestros reales, en vivo, 1 a 1 y cursos grabados, para estudiantes de cualquier país.",
        areaServed: SPANISH_SPEAKING.map((name) => ({ "@type": "Country", name })),
        availableLanguage: "es",
        ...(BUSINESS.email ? { email: BUSINESS.email } : {}),
        ...(sameAs.length ? { sameAs } : {}),
        ...(contact
          ? {
              contactPoint: {
                "@type": "ContactPoint",
                contactType: "customer service",
                availableLanguage: "es",
                ...(BUSINESS.email ? { email: BUSINESS.email } : {}),
                ...(BUSINESS.whatsapp ? { telephone: `+${BUSINESS.whatsapp}` } : {}),
              },
            }
          : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#sitio`,
        url: SITE_URL,
        name: "ADN Music",
        inLanguage: "es",
        publisher: { "@id": `${SITE_URL}/#organizacion` },
      },
    ],
  };
}

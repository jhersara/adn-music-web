import type { Metadata } from "next";
import { BUSINESS } from "@/lib/business";

/** Dirección pública del sitio, sin barra final. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://adnmusic.com.co").replace(/\/+$/, "");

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
];

/**
 * Datos de Open Graph comunes. Next.js reemplaza el bloque openGraph completo cuando una página
 * define el suyo, así que cada página los repite con este ayudante para no perder la marca.
 */
export function openGraph(og: NonNullable<Metadata["openGraph"]> = {}): Metadata["openGraph"] {
  return { type: "website", locale: "es_CO", siteName: "ADN Music", images: [SHARE_IMAGE], ...og };
}

/** Imagen que aparece al compartir un enlace en WhatsApp, Facebook o X (public/og.png). */
const SHARE_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "ADN Music, academia de música online: Encuentra tu voz. Haz música a tu manera.",
};

/** Escapa el JSON para meterlo dentro de <script> sin que un texto pueda cerrarlo. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

/** La academia, para el panel de información de Google. */
export function organizationLd() {
  const sameAs = [BUSINESS.whatsapp && `https://wa.me/${BUSINESS.whatsapp}`].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": `${SITE_URL}/#organizacion`,
        name: "ADN Music",
        url: SITE_URL,
        logo: `${SITE_URL}/icon-512.png`,
        description:
          "Academia de música online en Colombia: canto, técnica vocal, partituras e instrumentos con maestros reales, en vivo, 1 a 1 y cursos grabados.",
        areaServed: { "@type": "Country", name: "Colombia" },
        ...(BUSINESS.email ? { email: BUSINESS.email } : {}),
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#sitio`,
        url: SITE_URL,
        name: "ADN Music",
        inLanguage: "es-CO",
        publisher: { "@id": `${SITE_URL}/#organizacion` },
      },
    ],
  };
}

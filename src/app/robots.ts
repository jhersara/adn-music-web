import type { MetadataRoute } from "next";
import { PRIVATE_PATHS, SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    // "/cursos?*&": combinaciones de varios filtros del catálogo; son cientos y muestran lo mismo.
    rules: [{ userAgent: "*", allow: "/", disallow: [...PRIVATE_PATHS, "/cursos?*&"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

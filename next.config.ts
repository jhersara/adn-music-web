import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  poweredByHeader: false,
  // Cabeceras de seguridad. Cámara, micrófono y pantalla quedan permitidos solo para el propio sitio (aulas en vivo).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=()" },
        ],
      },
    ];
  },
  // Permite abrir el servidor de desarrollo desde un túnel de ngrok (pruebas fuera de la red local).
  allowedDevOrigins: ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.app", "*.ngrok.dev"],
  experimental: {
    // Portadas de cursos desde el panel (máx. 4 MB; Vercel acepta hasta 4,5 MB por petición).
    serverActions: { bodySizeLimit: "5mb" },
  },
  // Direcciones de la web anterior que pueden estar guardadas en Google o en favoritos.
  async redirects() {
    return [
      // Dominio anterior: todo adnmusic.com.co pasa al dominio nuevo con la misma ruta (308).
      {
        source: "/:path*",
        has: [{ type: "host", value: "adnmusic.com.co" }],
        destination: "https://adnmusicacademy.com/:path*",
        permanent: true,
      },
      { source: "/recuperar-contrasena", destination: "/recuperar", permanent: true },
      { source: "/gracias", destination: "/", permanent: true },
      // Técnica vocal se unió con canto (es el mismo curso).
      { source: "/clases/tecnica-vocal", destination: "/clases/canto", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "qudiuffkkwtgbvykgfmz.supabase.co", pathname: "/storage/v1/object/public/**" },
      // Fotos de apoyo de la portada (Unsplash, licencia libre).
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/photo-*" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

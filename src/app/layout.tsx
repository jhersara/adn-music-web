import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { Toaster } from "@/components/toast";
import { SITE_URL, openGraph } from "@/lib/seo";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "ADN Music",
  title: { default: "ADN Music | Academia de música online", template: "%s | ADN Music" },
  description:
    "Aprende canto, técnica vocal, partituras e instrumentos con maestros reales: clases en vivo, 1 a 1 y cursos grabados.",
  openGraph: openGraph(),
  twitter: { card: "summary_large_image" },
  // Direcciones fijas (en public/) y sin SVG: Google no admite SVG y pide que la dirección del ícono no cambie.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48 96x96 192x192", type: "image/x-icon" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
  },
  // Código de Google Search Console (opcional): se pega en Vercel como GOOGLE_SITE_VERIFICATION.
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = { themeColor: "#070707" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={archivo.variable} suppressHydrationWarning>
      <head>
        {/* Marca que hay JS antes de pintar, para ocultar la entrada animada sin parpadeo. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <Suspense fallback={null}>
          <SmoothScroll />
          <AnalyticsTracker />
        </Suspense>
        {children}
        <Toaster />
      </body>
    </html>
  );
}

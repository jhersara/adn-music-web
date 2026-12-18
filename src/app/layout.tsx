import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { Toaster } from "@/components/toast";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://adnmusic.com.co";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "ADN Music | Academia de música online", template: "%s | ADN Music" },
  description:
    "Aprende canto, técnica vocal, partituras e instrumentos con maestros reales: clases en vivo, 1 a 1 y cursos grabados.",
  openGraph: { type: "website", locale: "es_CO", siteName: "ADN Music" },
};

export const viewport: Viewport = { themeColor: "#070707" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={archivo.variable} suppressHydrationWarning>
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

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FinalCta } from "@/components/landing/parts";
import { GUIDES } from "@/lib/guides";
import { alternates, jsonLd, openGraph, shareImage, SITE_URL } from "@/lib/seo";

const TITLE = "Guías para cantar mejor: técnica vocal paso a paso | ADN Music";
const DESCRIPTION =
  "Guías gratuitas de ADN Music: calentamiento vocal, respiración para cantar, tipos de voz y ejercicios de técnica vocal, con pasos claros para practicar en casa.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: alternates("/guias"),
  openGraph: openGraph({ title: TITLE, description: DESCRIPTION, url: "/guias", images: [shareImage("guias", "Guías para cantar mejor de ADN Music")] }),
};

export default function GuidesPage() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Guías de canto y técnica vocal",
    itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.title, url: `${SITE_URL}/guias/${g.slug}` })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <SiteHeader />
      <main id="contenido">
        <section className="container-page pt-12 pb-14 md:pt-20">
          <h1 className="display max-w-5xl text-[clamp(2.6rem,8vw,6rem)]">Guías para cantar mejor.</h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">Pasos claros para practicar en casa, sin forzar la voz. Son gratis y no necesitas una cuenta.</p>
        </section>
        <ul className="container-page grid gap-5 pb-20 md:grid-cols-2 md:pb-28">
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <Link href={`/guias/${g.slug}`} className="group flex h-full flex-col justify-between gap-10 rounded-3xl border border-line bg-surface p-7 transition-colors hover:border-brand md:p-9">
                <div>
                  <h2 className="display text-[clamp(1.75rem,3.5vw,2.5rem)]">{g.title}</h2>
                  <p className="mt-4 text-muted">{g.metaDescription}</p>
                </div>
                <p className="flex items-center justify-between text-sm font-bold">
                  {g.minutes} min de lectura <ArrowUpRight size={22} aria-hidden="true" className="text-brand" />
                </p>
              </Link>
            </li>
          ))}
          <li className="md:col-span-2">
            <Link href="/glosario" className="flex items-center justify-between gap-6 rounded-3xl border border-line p-7 transition-colors hover:border-brand md:p-9">
              <div>
                <h2 className="text-xl font-extrabold">Glosario musical</h2>
                <p className="mt-2 text-muted">Compás, escala, acorde, registro vocal y otros términos explicados en palabras sencillas.</p>
              </div>
              <ArrowUpRight size={22} aria-hidden="true" className="shrink-0 text-brand" />
            </Link>
          </li>
        </ul>
        <FinalCta topic="canto" />
      </main>
      <SiteFooter />
    </>
  );
}

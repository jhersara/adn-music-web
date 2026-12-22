import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import AnimatedContent from "@/components/react-bits/AnimatedContent";
import { ArrowDot, tiltCard } from "@/components/home/sections";
import { Faqs, FinalCta, Formats, GuideLinks } from "@/components/landing/parts";
import { GUIDES } from "@/lib/guides";
import { HUB_FAQS, LANDINGS } from "@/lib/landings";
import { alternates, jsonLd, openGraph, shareImage, SITE_URL } from "@/lib/seo";

const TITLE = "Clases de música online · Academia virtual de música | ADN Music";
const DESCRIPTION =
  "Academia de música virtual en español: clases online de canto, técnica vocal, piano, guitarra, partituras y teoría, también para niños, desde cualquier país.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: alternates("/clases"),
  openGraph: openGraph({ title: TITLE, description: DESCRIPTION, url: "/clases", images: [shareImage("clases", "Clases de música online en ADN Music")] }),
};

const TILT = [-3, 2.5, -1.5, 3, -2.5, 1.5, -2];

export default function ClassesHub() {
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Clases", item: `${SITE_URL}/clases` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: HUB_FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <SiteHeader />
      <main id="contenido" className="overflow-x-clip">
        <section className="container-page pt-12 pb-10 md:pt-20">
          <AnimatedContent trigger="mount" distance={24} duration={0.9} ease="expo.out" stagger={0.08}>
            <p className="text-xs font-extrabold tracking-[0.16em] text-brand uppercase">Academia de música virtual</p>
            <h1 className="display mt-4 max-w-5xl text-[clamp(2.8rem,8.5vw,6.5rem)]">Clases de música online.</h1>
            <p className="mt-6 max-w-2xl text-lg text-muted">
              Aprende canto, técnica vocal, piano, guitarra, partituras o teoría musical con maestros reales, desde cualquier país de habla hispana.
              También tenemos clases para niños. Elige por dónde empezar.
            </p>
          </AnimatedContent>
        </section>

        <AnimatedContent
          as="ul"
          distance={60}
          rotate={-4}
          duration={0.9}
          ease="expo.out"
          stagger={0.07}
          threshold={0.05}
          className="container-page grid grid-cols-1 gap-x-5 gap-y-8 pt-8 pb-16 sm:grid-cols-2 lg:grid-cols-3"
        >
          {LANDINGS.map((l, i) => (
            <li key={l.slug}>
              <Link href={`/clases/${l.slug}`} style={{ rotate: `${TILT[i % TILT.length]}deg` }} className={`${tiltCard} h-[24rem]`}>
                <Image src={l.photo} alt="" fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgb(7_7_7/0.92)_100%)]" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6">
                  <div>
                    <h2 className="display text-[2rem]">{l.name}</h2>
                    <p className="mt-1 text-sm text-paper/75">{l.eyebrow}</p>
                  </div>
                  <ArrowDot />
                </div>
              </Link>
            </li>
          ))}
        </AnimatedContent>

        <Formats />
        <Faqs title="Preguntas frecuentes." faqs={HUB_FAQS} />
        <GuideLinks slugs={GUIDES.map((g) => g.slug)} />
        <FinalCta topic="música" />
      </main>
      <SiteFooter />
    </>
  );
}

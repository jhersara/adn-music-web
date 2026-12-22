import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FinalCta } from "@/components/landing/parts";
import { GLOSSARY } from "@/lib/glossary";
import { getLanding } from "@/lib/landings";
import { alternates, jsonLd, openGraph, SITE_URL } from "@/lib/seo";

const TITLE = "Glosario musical: 30 términos explicados fácil | ADN Music";
const DESCRIPTION =
  "Qué es un compás, una escala, un acorde, la armadura, el registro vocal o el vibrato: glosario musical en español con definiciones cortas y ejemplos.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: alternates("/glosario"),
  openGraph: openGraph({ title: TITLE, description: DESCRIPTION, url: "/glosario" }),
};

export default function GlossaryPage() {
  const url = `${SITE_URL}/glosario`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": url,
    name: "Glosario musical de ADN Music",
    inLanguage: "es",
    hasDefinedTerm: GLOSSARY.map((t) => ({ "@type": "DefinedTerm", name: t.name, description: t.text, url: `${url}#${t.id}`, inDefinedTermSet: url })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <SiteHeader />
      <main id="contenido">
        <section className="container-page pt-12 pb-14 md:pt-20">
          <h1 className="display max-w-5xl text-[clamp(2.6rem,8vw,6rem)]">Glosario musical.</h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">Las palabras que vas a oír en clase, explicadas en español sencillo y con ejemplos.</p>
          <nav aria-label="Términos" className="mt-10">
            <ul className="flex flex-wrap gap-2">
              {GLOSSARY.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="block rounded-full border border-line px-4 py-2.5 text-sm font-bold hover:border-brand hover:text-brand">{t.name}</a>
                </li>
              ))}
            </ul>
          </nav>
        </section>
        <dl className="container-page pb-20 md:pb-28">
          {GLOSSARY.map((t) => {
            const see = getLanding(t.see);
            return (
              <div key={t.id} id={t.id} className="grid scroll-mt-28 gap-3 border-t border-line py-8 md:grid-cols-[1fr_2fr] md:gap-10">
                <dt className="text-2xl font-black tracking-[-0.02em]">{t.name}</dt>
                <dd className="max-w-2xl text-muted">
                  <p className="text-lg">{t.text}</p>
                  {see && (
                    <p className="mt-3 text-sm">
                      Se trabaja en{" "}
                      <Link href={`/clases/${see.slug}`} className="font-bold text-paper underline underline-offset-4 hover:text-brand">
                        {see.eyebrow.toLowerCase()}
                      </Link>
                    </p>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        <FinalCta topic="música" />
      </main>
      <SiteFooter />
    </>
  );
}

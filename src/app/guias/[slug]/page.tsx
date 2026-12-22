import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Faqs, FinalCta, GuideLinks } from "@/components/landing/parts";
import { getGuide, type GuideBlock, GUIDES, GUIDES_UPDATED } from "@/lib/guides";
import { getLanding } from "@/lib/landings";
import { alternates, jsonLd, openGraph, shareImage, SITE_URL } from "@/lib/seo";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/guias/[slug]">): Promise<Metadata> {
  const g = getGuide((await params).slug);
  if (!g) return { title: "Página no encontrada", robots: { index: false } };
  const url = `/guias/${g.slug}`;
  return {
    title: { absolute: g.metaTitle },
    description: g.metaDescription,
    alternates: alternates(url),
    openGraph: openGraph({
      type: "article",
      title: g.metaTitle,
      description: g.metaDescription,
      url,
      modifiedTime: GUIDES_UPDATED,
      images: [shareImage("guias", `${g.title}, guía de ADN Music`)],
    }),
  };
}

const h2 = "display text-[clamp(1.75rem,4vw,2.75rem)]";

function Block({ block }: { block: GuideBlock }) {
  if (block.kind === "text")
    return (
      <section>
        <h2 className={h2}>{block.title}</h2>
        <div className="mt-5 max-w-2xl space-y-4 text-lg text-muted">
          {block.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>
    );
  if (block.kind === "steps")
    return (
      <section>
        <h2 className={h2}>{block.title}</h2>
        {block.intro && <p className="mt-5 max-w-2xl text-lg text-muted">{block.intro}</p>}
        <ol className="mt-8 border-t border-line">
          {block.steps.map((s, i) => (
            <li key={s.name} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2 border-b border-line py-6">
              <span className="pt-0.5 font-black text-brand tabular-nums">{i + 1}</span>
              <div>
                <h3 className="text-lg font-extrabold">{s.name}</h3>
                <p className="mt-1.5 max-w-2xl text-muted">{s.how}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    );
  return (
    <section>
      <h2 className={h2}>{block.title}</h2>
      {block.intro && <p className="mt-5 max-w-2xl text-lg text-muted">{block.intro}</p>}
      <div role="region" aria-label={block.title} tabIndex={0} className="mt-8 overflow-x-auto rounded-3xl border border-line">
        <table className="w-full min-w-[34rem] text-left">
          <thead className="bg-surface">
            <tr>
              {block.head.map((c) => (
                <th key={c} scope="col" className="p-4 font-extrabold md:p-5">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {block.rows.map((r) => (
              <tr key={r[0]} className="align-top">
                {r.map((c, i) =>
                  i === 0 ? (
                    <th key={c} scope="row" className="p-4 font-bold md:p-5">{c}</th>
                  ) : (
                    <td key={c} className="p-4 text-muted md:p-5">{c}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function GuidePage({ params }: PageProps<"/guias/[slug]">) {
  const g = getGuide((await params).slug);
  if (!g) notFound();
  const url = `${SITE_URL}/guias/${g.slug}`;
  const org = { "@type": "EducationalOrganization", "@id": `${SITE_URL}/#organizacion`, name: "ADN Music", url: SITE_URL };
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Guías", item: `${SITE_URL}/guias` },
          { "@type": "ListItem", position: 3, name: g.title, item: url },
        ],
      },
      {
        "@type": "Article",
        headline: g.title,
        description: g.metaDescription,
        image: `${SITE_URL}/share/guias.jpg`,
        datePublished: GUIDES_UPDATED,
        dateModified: GUIDES_UPDATED,
        inLanguage: "es",
        mainEntityOfPage: url,
        author: org,
        publisher: org,
      },
      {
        "@type": "FAQPage",
        mainEntity: g.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
  const classes = g.classes.flatMap((slug) => getLanding(slug) ?? []);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <SiteHeader />
      <main id="contenido" className="overflow-x-clip">
        <article>
          <header className="container-page pt-10 md:pt-16">
            <nav aria-label="Migas de pan" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
              <Link href="/" className="hover:text-paper">Inicio</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <Link href="/guias" className="hover:text-paper">Guías</Link>
            </nav>
            <h1 className="display mt-8 max-w-4xl text-[clamp(2.4rem,7vw,5rem)]">{g.title}</h1>
            <p className="mt-5 text-sm text-muted">Por ADN Music · {g.minutes} min de lectura</p>
            <div className="mt-10 max-w-3xl rounded-3xl bg-brand p-7 text-on-brand md:p-9">
              <h2 className="font-extrabold">Respuesta rápida</h2>
              <p className="mt-2 text-lg">{g.answer}</p>
            </div>
          </header>
          <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-16 py-16 md:gap-20 md:py-24">
            {g.blocks.map((b) => (
              <Block key={b.title} block={b} />
            ))}
            {classes.length > 0 && (
              <p className="max-w-2xl text-lg">
                ¿Quieres que un maestro te escuche y te corrija? Mira las{" "}
                {classes.map((l, i) => (
                  <span key={l.slug}>
                    {i > 0 && " y las "}
                    <Link href={`/clases/${l.slug}`} className="font-bold text-brand hover:underline">
                      clases de {l.name.toLowerCase()} online
                    </Link>
                  </span>
                ))}
                .
              </p>
            )}
          </div>
        </article>
        <Faqs title="Preguntas frecuentes." faqs={g.faqs} />
        <GuideLinks slugs={GUIDES.filter((x) => x.slug !== g.slug).map((x) => x.slug)} title="Sigue con otra guía." />
        <FinalCta topic="canto" />
      </main>
      <SiteFooter />
    </>
  );
}

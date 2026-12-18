import Link from "next/link";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LEGAL_UPDATED } from "@/lib/business";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Plantilla de los documentos legales: índice navegable, secciones numeradas y fecha de actualización. */
export function LegalDoc({
  title,
  intro,
  sections,
  other,
}: {
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
  other: { href: string; label: string };
}) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="px-5 pt-28 pb-24 md:pt-36">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Documento legal · Actualizado el {LEGAL_UPDATED}</p>
          <h1 className="display mt-4 text-[clamp(2.4rem,7vw,4.5rem)]">{title}</h1>
          <div className="mt-6 max-w-3xl text-lg text-muted">{intro}</div>

          <div className="mt-14 grid gap-12 lg:grid-cols-[240px_1fr]">
            <nav aria-label="Contenido" className="lg:sticky lg:top-28 lg:self-start">
              <p className="mb-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">Contenido</p>
              <ol className="grid gap-1.5 text-sm">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="text-muted hover:text-paper">
                      {i + 1}. {s.title}
                    </a>
                  </li>
                ))}
              </ol>
              <Link href={other.href} className="mt-6 inline-block text-sm font-bold text-brand hover:underline">
                {other.label} →
              </Link>
            </nav>

            <div className="max-w-3xl">
              {sections.map((s, i) => (
                <section key={s.id} id={s.id} aria-labelledby={`h-${s.id}`} className="scroll-mt-28 border-t border-line py-9 first:border-t-0 first:pt-0">
                  <h2 id={`h-${s.id}`} className="text-xl font-black">
                    {i + 1}. {s.title}
                  </h2>
                  <div className="legal mt-4 grid gap-4 leading-relaxed text-paper/85 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-paper [&_ul]:grid [&_ul]:gap-2">
                    {s.body}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

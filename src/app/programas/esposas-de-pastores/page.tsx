import type { Metadata } from "next";
import { alternates, openGraph } from "@/lib/seo";
import { ArrowDownRight } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { PastorsWivesForm } from "@/components/programs/pastors-wives-form";

export const metadata: Metadata = {
  title: "Programa para esposas de pastores",
  description: "Formación musical con propósito para esposas de pastores: voz, lectura musical y confianza para servir.",
  alternates: alternates("/programas/esposas-de-pastores"),
  openGraph: openGraph({
    title: "Programa para esposas de pastores | ADN Music",
    description: "Formación musical con propósito para esposas de pastores: voz, lectura musical y confianza para servir.",
    url: "/programas/esposas-de-pastores",
  }),
};

const STEPS = [
  ["01", "Acompañamiento humano", "Conocemos tu contexto y armamos contigo una ruta de acuerdo con tus tiempos y objetivos."],
  ["02", "Fundamentos que sirven", "Técnica vocal, oído, partituras y práctica musical de forma clara y aplicable."],
  ["03", "Una conversación inicial", "Completa la solicitud y te contactamos para contarte los siguientes pasos."],
];

export default function PastorsWivesPage() {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="container-page pt-12 pb-24 md:pt-20 md:pb-32">
        <p className="text-xs font-bold tracking-[0.12em] text-brand uppercase">Programa especial</p>
        <h1 className="display mt-4 max-w-4xl text-[clamp(2.5rem,8vw,5.5rem)]">Música con propósito para tu servicio.</h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          Un espacio de formación musical para esposas de pastores que quieren fortalecer su voz, su lectura musical y su confianza para servir.
        </p>
        <a href="#solicitud" className="btn btn-primary mt-8">
          Solicitar información <ArrowDownRight size={18} aria-hidden="true" />
        </a>

        <ol className="mt-20 grid gap-px overflow-hidden rounded-3xl border border-line bg-line md:grid-cols-3">
          {STEPS.map(([n, title, body]) => (
            <li key={n} className="bg-ink p-8">
              <p className="text-sm font-bold text-brand tabular-nums">{n}</p>
              <h2 className="mt-4 text-xl font-black tracking-[-0.02em]">{title}</h2>
              <p className="mt-3 text-muted">{body}</p>
            </li>
          ))}
        </ol>

        <section id="solicitud" className="mt-24 grid scroll-mt-24 gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="display text-[clamp(2rem,5vw,3.5rem)]">Cuéntanos cómo podemos acompañarte.</h2>
            <p className="mt-4 max-w-md text-muted">Revisamos cada solicitud de forma personal. No necesitas tener una cuenta para escribirnos.</p>
          </div>
          <PastorsWivesForm />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

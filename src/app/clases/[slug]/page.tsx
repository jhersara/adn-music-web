import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ChevronRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import AnimatedContent from "@/components/react-bits/AnimatedContent";
import { CourseCard } from "@/components/catalog/course-card";
import { CompareFormats, ContactButton, Details, Faqs, FinalCta, Formats, GuideLinks, OtherClasses } from "@/components/landing/parts";
import { type Course, formatPrice, getActiveCourses, getEnabledModalities } from "@/lib/courses";
import { type EnabledModalities, offersOf } from "@/lib/modalities";
import { LANDINGS, type Landing, coursesFor, getLanding } from "@/lib/landings";
import { LANDING_DETAILS } from "@/lib/landing-details";
import { alternates, jsonLd, openGraph, shareImage, SITE_URL } from "@/lib/seo";

export function generateStaticParams() {
  return LANDINGS.map((l) => ({ slug: l.slug }));
}

/**
 * Pregunta "¿Cuánto cuestan…?" armada con los precios reales de los cursos publicados de esta área.
 * Es lo primero que preguntan en Google y en las IA; sin cursos no se muestra (no se inventan precios).
 */
function priceFaq(l: Landing, courses: Course[], enabled: EnabledModalities) {
  const parts = courses.slice(0, 4).flatMap((c) => {
    const offers = offersOf(c, enabled);
    const list = offers.length ? offers.map((o) => `${o.title.toLowerCase()}, ${formatPrice(o.price, c.currency).toLowerCase()}`) : [formatPrice(Number(c.price), c.currency).toLowerCase()];
    return [`${c.title}: ${list.join("; ")}`];
  });
  if (!parts.length) return null;
  const closed = courses.slice(0, 4).every((c) => !c.enrollment_open);
  return {
    q: `¿Cuánto cuestan los ${l.coursesTitle.toLowerCase()}?`,
    a: `Estos son los precios de hoy en ADN Music. ${parts.join(". ")}. Cada curso muestra en su página qué incluye cada modalidad, y ${closed ? "las inscripciones abren pronto" : "si tienes un cupón de descuento lo aplicas al inscribirte"}.`,
  };
}

export async function generateMetadata({ params }: PageProps<"/clases/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const l = getLanding(slug);
  if (!l) return { title: "Página no encontrada", robots: { index: false } };
  const url = `/clases/${l.slug}`;
  return {
    title: { absolute: l.metaTitle },
    description: l.metaDescription,
    alternates: alternates(url),
    openGraph: openGraph({ title: l.metaTitle, description: l.metaDescription, url, images: [shareImage(l.slug, `${l.eyebrow} en ADN Music`)] }),
  };
}

export default async function LandingPage({ params }: PageProps<"/clases/[slug]">) {
  const { slug } = await params;
  const l = getLanding(slug);
  if (!l) notFound();
  const [all, enabled] = await Promise.all([getActiveCourses(), getEnabledModalities()]);
  const courses = coursesFor(l, all);
  const price = priceFaq(l, courses, enabled);
  const details = LANDING_DETAILS[l.slug];
  const faqs = [...(price ? [price] : []), ...l.faqs, ...(details?.faqs ?? [])];
  const url = `${SITE_URL}/clases/${l.slug}`;

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Clases", item: `${SITE_URL}/clases` },
          { "@type": "ListItem", position: 3, name: l.name, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
      ...(courses.length
        ? [
            {
              "@type": "ItemList",
              name: l.coursesTitle,
              itemListElement: courses.map((c, i) => ({
                "@type": "ListItem",
                position: i + 1,
                item: {
                  "@type": "Course",
                  url: `${SITE_URL}/cursos/${c.slug}`,
                  name: c.title,
                  description: c.short_description || l.metaDescription,
                  inLanguage: "es",
                  provider: { "@type": "EducationalOrganization", "@id": `${SITE_URL}/#organizacion`, name: "ADN Music", url: SITE_URL },
                },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <SiteHeader />
      <main id="contenido" className="overflow-x-clip">
        {/* Portada de la página */}
        <section className="container-page grid items-center gap-12 pt-10 pb-20 md:pt-16 lg:grid-cols-[1.15fr_1fr] lg:pb-28">
          <AnimatedContent trigger="mount" distance={24} duration={0.9} ease="expo.out" stagger={0.08}>
            <nav aria-label="Migas de pan" className="flex items-center gap-1.5 text-sm text-muted">
              <Link href="/" className="hover:text-paper">Inicio</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <Link href="/clases" className="hover:text-paper">Clases</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span className="text-paper">{l.name}</span>
            </nav>
            <p className="mt-8 text-xs font-extrabold tracking-[0.16em] text-brand uppercase">{l.hook ?? l.eyebrow}</p>
            <h1 className="display mt-4 text-[clamp(2.6rem,7.5vw,5.5rem)]">{l.h1}</h1>
            <p className="mt-6 max-w-xl text-lg text-muted">{l.intro}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a href="#cursos" className="btn btn-primary">
                Ver {l.coursesTitle.toLowerCase()} <ArrowDown size={18} aria-hidden="true" />
              </a>
              <ContactButton topic={l.name} />
            </div>
          </AnimatedContent>
          <AnimatedContent trigger="mount" delay={0.15} distance={40} rotate={-4} duration={1.1} ease="expo.out" className="relative isolate mx-auto w-full max-w-[26rem]">
            <div className="relative aspect-[4/5] rotate-[2.5deg] overflow-hidden rounded-[32px] border border-line shadow-[0_40px_80px_-40px_rgb(0_0_0/0.9)]">
              <Image src={l.photo} alt={l.eyebrow} fill priority sizes="(min-width: 1024px) 416px, 90vw" className="object-cover" />
              <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgb(7_7_7/0.85)_100%)]" />
              <p className="absolute inset-x-0 bottom-0 flex flex-wrap gap-2 p-6 text-xs font-bold">
                {["En vivo", ...(enabled.private ? ["1 a 1"] : []), ...(enabled.recorded ? ["Grabado"] : [])].map((t) => (
                  <span key={t} className="rounded-full bg-ink/80 px-3 py-1.5 backdrop-blur">{t}</span>
                ))}
              </p>
            </div>
            <span aria-hidden="true" className="absolute -top-4 -left-4 -z-10 size-full rotate-[-4deg] rounded-[32px] bg-brand" />
          </AnimatedContent>
        </section>

        {/* Qué vas a aprender */}
        <section className="border-y border-line bg-ink-soft py-20 md:py-28" aria-labelledby="t-aprender">
          <div className="container-page">
            <h2 id="t-aprender" className="display max-w-3xl text-[clamp(2rem,5vw,3.5rem)]">{l.learnTitle}</h2>
            <AnimatedContent as="ol" distance={32} duration={0.8} ease="expo.out" stagger={0.1} threshold={0.15} className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {l.learn.map((item, i) => (
                <li key={item.title} className={`flex flex-col rounded-3xl border p-7 ${i === 3 ? "border-brand bg-brand text-on-brand" : "border-line bg-surface"}`}>
                  <span className="text-sm font-black tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="display mt-10 text-[1.6rem] break-words hyphens-auto lg:text-[1.3rem]">{item.title}</h3>
                  <p className={`mt-3 text-[15px] ${i === 3 ? "text-on-brand/80" : "text-muted"}`}>{item.body}</p>
                </li>
              ))}
            </AnimatedContent>
          </div>
        </section>

        {/* Cursos de esta área */}
        <section id="cursos" className="container-page scroll-mt-24 py-20 md:py-28" aria-labelledby="t-cursos">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h2 id="t-cursos" className="display text-[clamp(2rem,5vw,3.5rem)]">{l.coursesTitle}</h2>
            <Link href="/cursos" className="text-sm font-bold text-brand hover:underline">Ver todo el catálogo</Link>
          </div>
          {courses.length ? (
            <AnimatedContent distance={32} duration={0.8} ease="expo.out" stagger={0.1} threshold={0.15} className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((c) => (
                <CourseCard key={c.id} course={c} />
              ))}
            </AnimatedContent>
          ) : (
            <div className="mt-10 flex flex-col items-start gap-6 rounded-3xl border border-dashed border-line-strong p-8 md:flex-row md:items-center md:justify-between md:p-10">
              <p className="max-w-xl text-lg">{l.emptyText}</p>
              <ContactButton topic={l.name} />
            </div>
          )}
        </section>

        {details && <Details sections={details.sections} />}
        {details ? <CompareFormats courses={courses} enabled={enabled} /> : <Formats />}
        {details && <GuideLinks slugs={details.guides} />}
        <Faqs title={`Preguntas sobre ${l.name.toLowerCase()}.`} faqs={faqs} />
        <OtherClasses current={l.slug} />
        <FinalCta topic={l.name} />
      </main>
      <SiteFooter />
    </>
  );
}

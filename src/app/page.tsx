import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, PlayCircle, Radio, UserPlus, UserRound } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Hero } from "@/components/home/hero";
import SplitText from "@/components/react-bits/SplitText";
import AnimatedContent from "@/components/react-bits/AnimatedContent";
import { getActiveCourses } from "@/lib/courses";
import { getHomepage, safeHref } from "@/lib/homepage";
import { TeacherCard } from "@/components/teachers/teacher-card";
import { FeaturedCourses, LearnCarousel, PlansCarousel, ProgramsShowcase, TeacherSpotlight } from "@/components/home/sections";
import { BUSINESS, contactLink } from "@/lib/business";
import { getPublicTeachers } from "@/lib/teachers-public";
import { alternates, jsonLd, openGraph, organizationLd } from "@/lib/seo";

const formats = [
  { icon: Radio, title: "En vivo grupal", body: "Clases con tu maestro y tu grupo, dentro de la plataforma." },
  { icon: UserRound, title: "1 a 1", body: "Clases personalizadas en el horario que acuerdes." },
  { icon: PlayCircle, title: "Cursos grabados", body: "Lecciones en video para practicar a tu ritmo." },
];


const benefits = [
  { title: "Maestros reales", body: "Aprende con músicos que conocen el escenario, la práctica y tus retos." },
  { title: "Ruta a tu medida", body: "Elige canto, técnica vocal, partituras o un instrumento según tu objetivo." },
  { title: "Avance visible", body: "Practica con intención y recibe seguimiento para saber qué sigue." },
];

/** Titular de sección: las palabras suben al entrar en pantalla (React Bits · SplitText). */
function SectionTitle({ id, text, className }: { id?: string; text: string; className: string }) {
  return (
    <SplitText
      tag="h2"
      id={id}
      text={text}
      splitType="words"
      delay={45}
      duration={0.8}
      ease="expo.out"
      from={{ opacity: 0, y: 28 }}
      to={{ opacity: 1, y: 0 }}
      textAlign="left"
      rootMargin="-60px"
      className={`display overflow-visible! ${className}`}
    />
  );
}

/** Ajustes comunes de aparición al hacer scroll (React Bits · AnimatedContent). */
const reveal = { distance: 24, duration: 0.7, ease: "expo.out", threshold: 0.15 } as const;

const steps = [
  { title: "Elige tu curso", body: "Explora el catálogo por instrumento, nivel y formato." },
  BUSINESS.paymentsEnabled
    ? { title: "Crea tu cuenta y paga", body: "Con PSE, Nequi, tarjeta o botón Bancolombia, sin salir de ADN Music." }
    : { title: "Crea tu cuenta e inscríbete", body: "Escoge la modalidad y te confirmamos el cupo y los medios de pago." },
  { title: "Entra a clase", body: "Tu aula en vivo y tus lecciones te esperan en tu panel." },
];

export async function generateMetadata(): Promise<Metadata> {
  const { config } = await getHomepage();
  return {
    title: { absolute: config.meta_title },
    description: config.meta_description,
    alternates: alternates("/"),
    openGraph: openGraph({ title: config.meta_title, description: config.meta_description, url: "/" }),
  };
}

export default async function HomePage() {
  const [{ config: home, sections, announcements }, courses, teachers] = await Promise.all([getHomepage(), getActiveCourses(), getPublicTeachers()]);
  const highlighted = courses.filter((c) => c.featured);
  const featured = home.show_featured_courses ? (highlighted.length ? highlighted : courses).slice(0, 3) : [];
  const [spotlight, ...otherTeachers] = teachers;
  const oneOnOne = contactLink("Hola, quiero información sobre las clases 1 a 1 de ADN Music.")?.href ?? "/cursos";
  const notice = home.show_announcement_bar ? announcements[0] : undefined;

  return (
    <>
      {notice && (
        <div role="region" aria-label="Anuncio" className="bg-brand text-on-brand">
          <p className="container-page flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2.5 text-center text-sm">
            <strong className="font-extrabold">{notice.title}</strong>
            <span>{notice.body}</span>
            {notice.link_label && notice.link_url && (
              <Link href={safeHref(notice.link_url)} className="inline-flex items-center gap-1 font-bold underline underline-offset-4">
                {notice.link_label} <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            )}
          </p>
        </div>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(organizationLd())} />
      <SiteHeader />
      <main id="contenido" className="overflow-x-clip">
        <Hero
          title={home.hero_title}
          subtitle={home.hero_subtitle}
          ctaLabel={home.hero_cta_label}
          ctaHref={safeHref(home.hero_cta_url)}
          showMethod={home.show_how_it_works}
        />

        {/* Formatos */}
        <section aria-label="Formatos de clase" className="border-y border-line bg-ink-soft">
          <AnimatedContent as="ul" {...reveal} threshold={0} stagger={0.08} className="container-page grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
            {formats.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4 py-7 md:px-8 md:first:pl-0">
                <Icon size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                <div>
                  <h2 className="font-extrabold">{title}</h2>
                  <p className="mt-1 text-sm text-muted">{body}</p>
                </div>
              </li>
            ))}
          </AnimatedContent>
        </section>

        {/* Áreas de estudio: tarjetas inclinadas que se deslizan */}
        {sections.show_learn && (
          <LearnCarousel content={sections.learn} title={<SectionTitle id="t-instrumentos" text={sections.learn.title} className="max-w-3xl text-[clamp(2.4rem,6.5vw,5rem)]" />} />
        )}

        {/* Cursos destacados (se marcan en el panel; si no hay, los primeros del catálogo) */}
        <FeaturedCourses courses={featured} content={sections.courses} title={<SectionTitle id="t-destacados" text={sections.courses.title} className="max-w-3xl text-[clamp(2.4rem,6.5vw,5rem)]" />} />

        {/* Beneficios */}
        {home.show_benefits && (
        <section className="container-page pb-24 md:pb-32" aria-labelledby="t-beneficios">
          <div className="grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-end">
            <SectionTitle id="t-beneficios" text={home.benefits_title} className="text-[clamp(2.2rem,6vw,4.25rem)]" />
            <p className="max-w-md text-muted md:justify-self-end">{home.benefits_body}</p>
          </div>
          <AnimatedContent {...reveal} distance={32} stagger={0.1} className="mt-12 grid gap-4 md:grid-cols-3">
            {benefits.map((b, i) => (
              <article
                key={b.title}
                className={`flex flex-col rounded-3xl border p-7 md:pt-16 ${
                  i === 2 ? "border-brand bg-brand text-on-brand" : "border-line bg-surface"
                }`}
              >
                <h3 className="display text-[2rem]">{b.title}</h3>
                <p className={`mt-3 text-[15px] ${i === 2 ? "text-on-brand/80" : "text-muted"}`}>{b.body}</p>
              </article>
            ))}
          </AnimatedContent>
        </section>
        )}

        {/* Formas de aprender y precios */}
        {sections.show_plans && (
          <PlansCarousel
            content={sections.plans}
            courses={courses}
            fallbackHref={oneOnOne}
            title={<SectionTitle id="t-planes" text={sections.plans.title} className="max-w-3xl text-[clamp(2.4rem,6.5vw,5rem)]" />}
          />
        )}

        {/* Cómo funciona */}
        {home.show_how_it_works && (
        <section id="como-funciona" className="scroll-mt-20 bg-brand py-24 text-on-brand md:py-32" aria-labelledby="t-como">
          <div className="container-page grid gap-14 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <SectionTitle id="t-como" text="Tu camino para aprender música." className="text-[clamp(2.4rem,6.5vw,4.75rem)]" />
              <p className="mt-6 max-w-sm text-on-brand/80">La tecnología se queda en segundo plano. Tú te concentras en escuchar, practicar y disfrutar.</p>
            </div>
            <AnimatedContent as="ol" {...reveal} stagger={0.12} className="border-t border-on-brand/25">
              {steps.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[3rem_1fr] gap-2 border-b border-on-brand/25 py-7 md:grid-cols-[4.5rem_1fr]">
                  <span className="pt-1 text-sm font-black tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3 className="display text-[clamp(1.5rem,3.2vw,2.25rem)]">{s.title}</h3>
                    <p className="mt-2 text-on-brand/80">{s.body}</p>
                  </div>
                </li>
              ))}
            </AnimatedContent>
          </div>
        </section>
        )}

        {/* Maestros */}
        {home.show_teachers && (
        <section id="maestros" className="container-page scroll-mt-20 py-24 md:py-32" aria-labelledby="t-maestros">
          <div className="grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-end">
            <SectionTitle id="t-maestros" text={sections.teachers.title} className="text-[clamp(2.2rem,6vw,4.25rem)]" />
            {sections.teachers.body && <p className="max-w-md text-muted md:justify-self-end">{sections.teachers.body}</p>}
          </div>
          {spotlight ? (
            <>
              <AnimatedContent {...reveal} distance={32} className="mt-12">
                <TeacherSpotlight teacher={spotlight} eyebrow={sections.teachers.eyebrow} />
              </AnimatedContent>
              {otherTeachers.length > 0 && (
                <AnimatedContent {...reveal} stagger={0.1} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {otherTeachers.slice(0, 3).map((t) => (
                    <TeacherCard key={t.id} teacher={t} />
                  ))}
                </AnimatedContent>
              )}
              {teachers.length > 4 && (
                <Link href="/maestros" className="btn btn-ghost mt-8">
                  Ver todos los maestros <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              )}
            </>
          ) : (
          <AnimatedContent {...reveal} className="mt-12 flex flex-col items-start gap-5 rounded-3xl border border-dashed border-line-strong p-8 md:flex-row md:items-center md:justify-between md:p-10">
            <p className="max-w-xl text-lg">Muy pronto conocerás aquí a los maestros que harán parte de tu recorrido en ADN Music.</p>
            <Link href="/cursos" className="btn btn-ghost">
              Ver los cursos <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </AnimatedContent>
          )}
        </section>
        )}

        {/* Programas especiales */}
        {home.show_special_programs && (
          <ProgramsShowcase content={sections.programs} title={<SectionTitle id="t-programas" text={sections.programs.title} className="text-[clamp(2.4rem,6.5vw,5rem)]" />} />
        )}

        {/* Cierre */}
        {home.show_final_cta && (
        <section className="container-page pb-24 md:pb-32">
          <AnimatedContent {...reveal} distance={40} className="flex flex-col gap-8 rounded-[32px] border border-line bg-surface p-8 md:flex-row md:items-end md:justify-between md:p-14">
            <div>
              <SectionTitle text="Haz espacio para la música." className="text-[clamp(2.4rem,7vw,5rem)]" />
              <p className="mt-4 text-muted">Una práctica constante puede comenzar con una sola decisión.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/cursos" className="btn btn-light">
                Ver cursos <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/registro" className="btn btn-ghost">
                <UserPlus size={18} aria-hidden="true" /> Crear cuenta
              </Link>
            </div>
          </AnimatedContent>
        </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

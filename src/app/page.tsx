import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, PlayCircle, Radio, UserPlus, UserRound } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Hero } from "@/components/home/hero";
import SplitText from "@/components/react-bits/SplitText";
import AnimatedContent from "@/components/react-bits/AnimatedContent";
import { CourseCard } from "@/components/catalog/course-card";
import { getActiveCourses } from "@/lib/courses";
import { getHomepage, safeHref } from "@/lib/homepage";
import { TeacherCard } from "@/components/teachers/teacher-card";
import { getPublicTeachers } from "@/lib/teachers-public";

const formats = [
  { icon: Radio, title: "En vivo grupal", body: "Clases con tu maestro y tu grupo, dentro de la plataforma." },
  { icon: UserRound, title: "1 a 1", body: "Clases personalizadas en el horario que acuerdes." },
  { icon: PlayCircle, title: "Cursos grabados", body: "Lecciones en video para practicar a tu ritmo." },
];

const instruments = [
  { slug: "canto", name: "Canto", note: "Encuentra tu voz y cuídala" },
  { slug: "tecnica-vocal", name: "Técnica vocal", note: "Respiración, afinación y resistencia" },
  { slug: "piano", name: "Piano", note: "Desde cero hasta acompañar" },
  { slug: "guitarra", name: "Guitarra", note: "Acordes, ritmo y repertorio" },
  { slug: "partituras", name: "Partituras", note: "Lee música con seguridad" },
  { slug: "teoria", name: "Teoría musical", note: "Armonía para entender lo que tocas" },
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
  { title: "Crea tu cuenta y paga", body: "Con PSE, Nequi, tarjeta o botón Bancolombia, sin salir de ADN Music." },
  { title: "Entra a clase", body: "Tu aula en vivo y tus lecciones te esperan en tu panel." },
];

export async function generateMetadata(): Promise<Metadata> {
  const { config } = await getHomepage();
  return {
    title: { absolute: config.meta_title },
    description: config.meta_description,
    openGraph: { title: config.meta_title, description: config.meta_description },
  };
}

export default async function HomePage() {
  const [{ config: home, announcements }, courses, teachers] = await Promise.all([getHomepage(), getActiveCourses(), getPublicTeachers()]);
  const featured = home.show_featured_courses ? courses.filter((c) => c.featured).slice(0, 3) : [];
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

        {/* Cursos destacados (se marcan en el panel) */}
        {featured.length > 0 && (
          <section className="container-page pt-24 md:pt-32" aria-labelledby="t-destacados">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <SectionTitle id="t-destacados" text="Empieza por aquí." className="max-w-3xl text-[clamp(2.2rem,6vw,4.25rem)]" />
              <Link href="/cursos" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-brand hover:underline">
                Ver todos los cursos <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <AnimatedContent as="ul" {...reveal} stagger={0.08} className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((c) => (
                <li key={c.id}>
                  <CourseCard course={c} />
                </li>
              ))}
            </AnimatedContent>
          </section>
        )}

        {/* Instrumentos: entrada al catálogo */}
        <section className="container-page py-24 md:py-32" aria-labelledby="t-instrumentos">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionTitle id="t-instrumentos" text="Cursos para hacer música, no solo teoría." className="max-w-3xl text-[clamp(2.2rem,6vw,4.25rem)]" />
            <Link href="/cursos" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-brand hover:underline">
              Ver todo el catálogo <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <AnimatedContent as="ul" {...reveal} stagger={0.06} className="mt-12 grid border-t border-line md:grid-cols-2 md:gap-x-10">
            {instruments.map((it) => (
              <li key={it.slug} className="border-b border-line">
                <Link
                  href={`/cursos?instrumento=${it.slug}`}
                  className="group flex items-center justify-between gap-6 py-6 transition-colors md:py-7"
                >
                  <span>
                    <span className="display block text-[clamp(1.6rem,3.6vw,2.4rem)] transition-colors group-hover:text-brand">{it.name}</span>
                    <span className="mt-1 block text-sm text-muted">{it.note}</span>
                  </span>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong transition-all duration-300 group-hover:rotate-45 group-hover:border-brand group-hover:bg-brand group-hover:text-on-brand">
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </AnimatedContent>
        </section>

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
            <SectionTitle id="t-maestros" text="Maestros que escuchan antes de enseñar." className="text-[clamp(2.2rem,6vw,4.25rem)]" />
            <p className="max-w-md text-muted md:justify-self-end">El acompañamiento correcto puede cambiar la forma en la que vives tu instrumento.</p>
          </div>
          {teachers.length ? (
            <>
              <AnimatedContent {...reveal} stagger={0.1} className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {teachers.slice(0, 6).map((t) => (
                  <TeacherCard key={t.id} teacher={t} />
                ))}
              </AnimatedContent>
              {teachers.length > 6 && (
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
        <section className="container-page pb-24 md:pb-32" aria-labelledby="t-programas">
          <SectionTitle id="t-programas" text="Rutas para cada etapa." className="max-w-3xl text-[clamp(2.2rem,6vw,4.25rem)]" />
          <AnimatedContent {...reveal} distance={32} stagger={0.1} className="mt-12 grid gap-4 md:grid-cols-2">
            <article className="flex flex-col justify-between gap-10 rounded-3xl border border-line bg-surface p-8">
              <div>
                <h3 className="display text-[2rem]">Clases para niños</h3>
                <p className="mt-3 text-muted">Primeros pasos musicales con actividades cercanas, creativas y adaptadas a su edad.</p>
              </div>
              <Link href="/cursos?q=niños" className="inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline">
                Conocer esta ruta <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </article>
            <article className="flex flex-col justify-between gap-10 rounded-3xl border border-line bg-surface p-8">
              <div>
                <h3 className="display text-[2rem]">Programa para esposas de pastores</h3>
                <p className="mt-3 text-muted">Formación musical para la voz y el servicio, ajustada a los tiempos de cada comunidad.</p>
              </div>
              <Link href="/programas/esposas-de-pastores" className="inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline">
                Solicitar información <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </article>
          </AnimatedContent>
        </section>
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

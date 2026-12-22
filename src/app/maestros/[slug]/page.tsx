import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowUpRight, BadgeCheck, MessageCircle, Quote, Star } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SoonBadge } from "@/components/catalog/course-card";
import { ArrowDot, Eyebrow, tiltCard } from "@/components/home/sections";
import { Rating } from "@/components/teachers/teacher-card";
import { alternates, openGraph } from "@/lib/seo";
import { findPublicTeacher, initials, type PublicReview, type PublicTeacher } from "@/lib/teachers-public";
import { getTeacherProfile, type TeacherCourse, type TeacherView } from "@/lib/teacher-profile";
import { BUSINESS } from "@/lib/business";
import { SITE_URL } from "@/lib/env";

export async function generateMetadata({ params }: PageProps<"/maestros/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const teacher = await findPublicTeacher(slug);
  if (!teacher) return { title: "Maestro no encontrado" };
  const title = `${teacher.name} · Maestro`;
  const description = teacher.bio?.slice(0, 160) || `Conoce a ${teacher.name} y aprende música con ADN Music.`;
  return {
    title,
    description,
    alternates: alternates(`/maestros/${teacher.slug}`),
    openGraph: openGraph({ title, description, type: "profile", url: `/maestros/${teacher.slug}` }),
  };
}

/** Datos estructurados para buscadores. Se escapa "<" para que el JSON no pueda cerrar la etiqueta. */
function PersonJsonLd({ teacher }: { teacher: PublicTeacher }) {
  const count = Number(teacher.rating_count ?? 0);
  const json = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Person",
    name: teacher.name,
    jobTitle: teacher.specialty || "Maestro de música",
    description: teacher.bio || undefined,
    url: `${SITE_URL}/maestros/${teacher.slug}`,
    worksFor: { "@type": "Organization", name: BUSINESS.brand, url: SITE_URL },
    aggregateRating: count
      ? { "@type": "AggregateRating", ratingValue: Number(teacher.rating_average ?? 0).toFixed(1), reviewCount: count }
      : undefined,
  }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

/* ───────────────────────── Piezas ───────────────────────── */

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Disco de vinilo con la foto del maestro (o sus iniciales) en la etiqueta. */
function Vinyl({ v }: { v: TeacherView }) {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-square w-[min(60vw,20rem)] shrink-0 rounded-full bg-ink shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] [background-image:repeating-radial-gradient(circle,rgb(255_255_255/0.06)_0_1px,transparent_1px_5px)] motion-safe:animate-[spin_24s_linear_infinite]"
    >
      <div className="absolute inset-[30%] overflow-hidden rounded-full bg-paper">
        {v.avatar ? (
          <Image src={v.avatar} alt={`Foto de ${v.teacher.name}`} fill sizes="128px" priority className="object-cover" />
        ) : (
          <span className="display grid h-full place-items-center text-[clamp(2rem,7vw,3.25rem)] text-ink">{initials(v.teacher.name)}</span>
        )}
      </div>
      <span className="absolute inset-[48.5%] rounded-full bg-ink" />
    </div>
  );
}

/** Botón de clase 1 a 1: WhatsApp (o correo) si está configurado; si no, el curso que ofrece 1 a 1. */
function PrivateLink({ v, className }: { v: TeacherView; className: string }) {
  if (v.privateHref)
    return (
      <a href={v.privateHref} target="_blank" rel="noopener noreferrer" className={className}>
        <MessageCircle size={18} aria-hidden="true" /> Pedir clase 1 a 1
      </a>
    );
  if (v.privateCourse)
    return (
      <Link href={`${v.privateCourse.href}#inscripcion`} className={className}>
        Ver clases 1 a 1 <ArrowUpRight size={18} aria-hidden="true" />
      </Link>
    );
  return null;
}

function Price({ c }: { c: TeacherCourse }) {
  if (!c.from) return <span className="text-paper/70">Muy pronto</span>;
  return (
    <span className="tabular-nums">
      {c.manyPrices && <span className="mr-1 text-xs font-bold tracking-[0.12em] uppercase opacity-70">Desde</span>}
      {c.from}
    </span>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="flex gap-0.5 text-brand" role="img" aria-label={`${value} de 5 estrellas`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={16} aria-hidden="true" className={i < value ? "fill-current" : "opacity-30"} />
      ))}
    </span>
  );
}

function ReviewCard({ review }: { review: PublicReview }) {
  return (
    <figure className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-7">
      <Stars value={review.stars} />
      <blockquote className="text-lg leading-snug font-bold">“{review.comment || "Una experiencia que dejó huella."}”</blockquote>
      <figcaption className="mt-auto text-sm text-muted">
        {review.is_official ? review.official_author_name || BUSINESS.brand : "Estudiante de ADN Music"}
        <span className="ml-2 text-xs text-muted-2">{review.is_official ? "Reseña oficial" : "Reseña verificada"}</span>
      </figcaption>
    </figure>
  );
}

/* ───────────────────────── Perfil ───────────────────────── */

async function TeacherDetail({ params }: { params: PageProps<"/maestros/[slug]">["params"] }) {
  const { slug } = await params;
  const found = await findPublicTeacher(slug);
  if (!found) notFound();
  // Enlaces viejos (/maestros/<id>) o con otra forma del nombre: a la dirección oficial.
  // El proxy ya lo hace con un 308; esto es por si alguno llega hasta aquí.
  if (slug !== found.slug) permanentRedirect(`/maestros/${found.slug}`);
  const v = await getTeacherProfile(found.id);
  if (!v) notFound();
  const t = v.teacher;
  const bio = t.bio?.trim() || "Un maestro preparado para acompañarte en tu recorrido musical.";
  // Una biografía corta se lee como cita grande; una larga, como texto normal.
  const shortBio = bio.length <= 200 && !bio.includes("\n");
  const stats = [
    { n: v.courses.length, label: plural(v.courses.length, "curso", "cursos") },
    { n: v.teaches.length, label: plural(v.teaches.length, "instrumento", "instrumentos") },
    { n: v.modalities.length, label: plural(v.modalities.length, "modalidad", "modalidades") },
  ];
  const hasPrivate = Boolean(v.privateHref || v.privateCourse);

  return (
    <>
      <PersonJsonLd teacher={t} />

      {/* Cartel: nombre gigante sobre naranja y el disco con su foto */}
      <div className="container-page">
        <section className="relative mt-8 overflow-hidden rounded-[32px] bg-brand text-on-brand" aria-labelledby="t-maestro">
          <div className="grid items-center gap-10 p-7 pt-9 md:p-12 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <Eyebrow className="text-on-brand">Maestro de ADN Music</Eyebrow>
              <h1 id="t-maestro" className="display mt-5 text-[clamp(2.5rem,10.5vw,7.5rem)] leading-[0.85] hyphens-auto">
                {t.name}
              </h1>
              <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-lg font-bold">
                {t.specialty || "Maestro de música"}
                {t.official_badge && (
                  <span className="inline-flex items-center gap-1.5 text-sm">
                    <BadgeCheck size={18} aria-hidden="true" /> {t.official_badge_label || "Verificado por ADN Music"}
                  </span>
                )}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {v.courses.length > 0 && (
                  <a href="#cursos" className="inline-flex h-13 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-extrabold text-paper transition-colors hover:bg-ink-soft">
                    Ver sus cursos <ArrowUpRight size={18} aria-hidden="true" />
                  </a>
                )}
                <PrivateLink
                  v={v}
                  className="inline-flex h-13 items-center gap-2 rounded-full border-2 border-ink px-6 text-[15px] font-extrabold transition-colors hover:bg-ink hover:text-paper"
                />
              </div>
            </div>
            <div className="flex justify-center lg:justify-end">
              <Vinyl v={v} />
            </div>
          </div>
          <dl className="grid grid-cols-3 border-t-2 border-dashed border-on-brand/30">
            {stats.map((s) => (
              <div key={s.label} className="min-w-0 border-on-brand/30 p-5 not-first:border-l-2 not-first:border-dashed md:px-12 md:py-7">
                <dt className="sr-only">{s.label}</dt>
                <dd>
                  <span className="display block text-[clamp(2rem,6vw,3.5rem)] tabular-nums">{s.n}</span>
                  <span className="text-sm font-bold opacity-80">{s.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* Sobre el maestro */}
      <section className="container-page grid gap-8 py-24 md:grid-cols-[auto_1fr] md:gap-16 md:py-32" aria-label={`Sobre ${t.name}`}>
        <Quote size={56} aria-hidden="true" className="text-brand" />
        <div>
          {shortBio ? (
            <p className="display max-w-4xl text-[clamp(1.9rem,4.5vw,3.5rem)] leading-[1.02] normal-case">{bio}</p>
          ) : (
            <p className="max-w-3xl text-[clamp(1.2rem,2.4vw,1.6rem)] leading-relaxed font-bold whitespace-pre-line">{bio}</p>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Rating teacher={t} />
            {v.teaches.map((i) => (
              <span key={i.name} className="rounded-full border border-line-strong px-3.5 py-1.5 text-sm font-bold">
                {i.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Sus cursos: tarjetas inclinadas en carrusel, como en el inicio */}
      <section id="cursos" className="scroll-mt-24 pb-24 md:pb-32" aria-labelledby="t-cursos">
        <div className="container-page flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <Eyebrow>Sus cursos</Eyebrow>
            <h2 id="t-cursos" className="display mt-4 text-[clamp(2.4rem,6.5vw,5rem)]">
              Aprende con {firstName(t.name)}.
            </h2>
          </div>
          {v.courses.length > 1 && (
            <p className="max-w-sm text-muted md:text-right">Desliza para ver todos. Cada curso muestra sus modalidades y el precio desde el que empieza.</p>
          )}
        </div>
        {v.courses.length ? (
          <ul className="mt-12 flex snap-x snap-mandatory scroll-px-[max(1.25rem,calc((100vw_-_1180px)/2))] gap-5 overflow-x-auto px-[max(1.25rem,calc((100vw_-_1180px)/2))] pt-6 pb-10 [scrollbar-width:none] md:px-[max(2rem,calc((100vw_-_1180px)/2))] [&::-webkit-scrollbar]:hidden">
            {v.courses.map((c, i) => (
              <li key={c.course.id} className="shrink-0 snap-start">
                <Link href={c.href} style={{ rotate: `${[-2.5, 2, -1.5, 2.5, -2, 1.5][i % 6]}deg` }} className={`${tiltCard} h-[28rem] w-[17.5rem] sm:w-[19rem]`}>
                  <Image src={c.cover} alt="" fill sizes="304px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgb(7_7_7/0.1)_20%,rgb(7_7_7/0.95)_100%)]" />
                  <span className="absolute top-4 left-4 rounded-full bg-ink/80 px-3 py-1.5 text-xs font-bold backdrop-blur">{c.instrument}</span>
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    {!c.course.enrollment_open && <SoonBadge className="mb-4" />}
                    <h3 className="display text-[1.85rem] leading-[0.95]">{c.course.title}</h3>
                    <p className="mt-2 text-sm text-paper/75">{c.modalities.join(" · ") || c.level}</p>
                    <div className="mt-5 flex items-center justify-between gap-4 font-extrabold">
                      <Price c={c} />
                      <ArrowDot />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="container-page mt-6 text-muted">
            Todavía no tiene cursos publicados.{" "}
            <Link href="/cursos" className="font-bold text-paper hover:text-brand">
              Ver todo el catálogo
            </Link>
          </p>
        )}
      </section>

      {/* Clases 1 a 1 */}
      {hasPrivate && (
        <section className="container-page pb-24 md:pb-32" aria-labelledby="t-privada">
          <div className="grid items-end gap-8 rounded-[32px] bg-brand p-8 text-on-brand md:grid-cols-[1fr_auto] md:p-12">
            <div>
              <Eyebrow className="text-on-brand">Clases 1 a 1</Eyebrow>
              <h2 id="t-privada" className="display mt-4 text-[clamp(2.2rem,5.5vw,4rem)]">
                Una clase solo para ti.
              </h2>
              <p className="mt-4 max-w-lg text-on-brand/85">
                Cuéntale qué quieres trabajar, tu nivel y tu horario. Te confirmamos disponibilidad y precio antes de cualquier pago.
              </p>
            </div>
            <PrivateLink
              v={v}
              className="inline-flex h-13 items-center gap-2 justify-self-start rounded-full bg-ink px-6 text-[15px] font-extrabold text-paper transition-colors hover:bg-ink-soft"
            />
          </div>
        </section>
      )}

      {/* Reseñas */}
      <section className="container-page pb-24 md:pb-32" aria-labelledby="t-resenas">
        <Eyebrow>Reseñas</Eyebrow>
        <h2 id="t-resenas" className="display mt-4 text-[clamp(2.2rem,5.5vw,4rem)]">
          Lo que dicen sus estudiantes.
        </h2>
        {v.reviews.length ? (
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {v.reviews.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        ) : (
          <div className="mt-8 flex flex-col gap-5 rounded-[28px] border border-dashed border-line-strong p-7 sm:flex-row sm:items-center">
            <Stars value={0} />
            <p className="max-w-xl text-muted">
              Las reseñas aparecen cuando sus estudiantes terminan un curso y el equipo de ADN Music las aprueba. Tú puedes ser de los primeros.
            </p>
          </div>
        )}
      </section>
    </>
  );
}

export default function TeacherPage({ params }: PageProps<"/maestros/[slug]">) {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="overflow-x-clip pt-8 md:pt-12">
        <div className="container-page">
          <Link href="/maestros" className="inline-flex items-center gap-2 text-sm text-muted hover:text-paper">
            <ArrowLeft size={16} aria-hidden="true" /> Todos los maestros
          </Link>
        </div>
        <Suspense fallback={<div className="container-page mt-8 h-96 animate-pulse rounded-[32px] bg-surface" />}>
          <TeacherDetail params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

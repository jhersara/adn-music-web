import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Check, ChevronDown, ListMusic, Play } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { courseImage, SoonBadge } from "@/components/catalog/course-card";
import { Eyebrow, tiltCard } from "@/components/home/sections";
import { Rating, TeacherAvatar } from "@/components/teachers/teacher-card";
import { alternates, jsonLd, openGraph, SITE_URL } from "@/lib/seo";
import { LANDINGS } from "@/lib/landings";
import { getInstruments, instrumentOf, instrumentPhoto } from "@/lib/instruments";
import {
  type Course,
  formatPrice,
  getCourseBySlug,
  getCourseOutline,
  getCourseSlugById,
  getEnabledModalities,
  labelFor,
  type OutlineModule,
} from "@/lib/courses";
import { mainCategory } from "@/lib/category";
import { type ModalityKey, type Offer, offersOf } from "@/lib/modalities";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import { getPublicTeacher, type PublicTeacher } from "@/lib/teachers-public";
import { createClient } from "@/lib/supabase/server";
import { BUSINESS, contactLink } from "@/lib/business";
import { enrollHref, modalityPhotos } from "@/lib/enroll";
import { getHomepage } from "@/lib/homepage";
import { BrandMark, Wordmark } from "@/components/brand";

export async function generateMetadata({ params }: PageProps<"/cursos/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) return { title: "Curso no encontrado", robots: { index: false } };
  const description = course.short_description || course.description.slice(0, 160) || undefined;
  const image = courseImage(course.image_url);
  return {
    title: course.title,
    description,
    alternates: alternates(`/cursos/${course.slug}`),
    // Los cursos de demostración no deben aparecer en Google.
    ...(course.is_demo ? { robots: { index: false, follow: true } } : {}),
    openGraph: openGraph({
      title: `${course.title} | ADN Music`,
      description,
      url: `/cursos/${course.slug}`,
      ...(image ? { images: [{ url: image, alt: course.title }] } : {}),
    }),
  };
}

/** Ficha del curso para Google (resultados enriquecidos de cursos). */
function courseLd(course: Course, offers: Offer[]) {
  const url = `${SITE_URL}/cursos/${course.slug}`;
  const image = courseImage(course.image_url);
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.short_description || course.description.slice(0, 300) || course.title,
    url,
    inLanguage: "es",
    ...(image ? { image } : {}),
    provider: { "@type": "EducationalOrganization", name: "ADN Music", sameAs: SITE_URL },
    offers: (offers.length ? offers : [{ title: course.title, price: Number(course.price) }]).map((o) => ({
      "@type": "Offer",
      name: o.title,
      category: o.price === 0 ? "Free" : "Paid",
      price: o.price,
      priceCurrency: course.currency,
      url,
      // Con las inscripciones cerradas no se anuncia como disponible.
      ...(course.enrollment_open ? { availability: "https://schema.org/InStock" } : {}),
    })),
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online" },
  };
}

const SIDE = (i: number) => String(i + 1).padStart(2, "0");
const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

/* ───────────────────────── Inscripción ───────────────────────── */

type Viewer = { userId: string | null; enrolled: boolean };

async function getViewer(courseId: string): Promise<Viewer> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub ?? null;
  if (!userId) return { userId, enrolled: false };
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("status")
    .eq("course_id", courseId)
    .eq("student_id", userId)
    .maybeSingle();
  return { userId, enrolled: Boolean(enrollment && enrollment.status !== "cancelled") };
}

type PlanPhotos = Record<ModalityKey, string>;

/** Mensaje para quien pregunta por un curso que aún no abre inscripciones. */
const askAbout = (course: Course) =>
  contactLink(`Hola, quiero saber cuándo abren las inscripciones de "${course.title}".`, `Inscripciones: ${course.title}`);

/** Lo que va en lugar del botón de inscribirse mientras el curso no recibe inscripciones. */
function SoonAction({ course, featured, muted }: { course: Course; featured: boolean; muted: string }) {
  const ask = askAbout(course);
  return (
    <div className={`grid gap-1 border-t pt-5 ${featured ? "border-on-brand/25" : "border-line"}`}>
      <p className="font-extrabold">Inscripciones pronto</p>
      {ask ? (
        <a href={ask.href} target="_blank" rel="noopener noreferrer" className={`justify-self-start text-sm font-bold underline underline-offset-4 ${muted}`}>
          Pregúntanos cuándo abren
        </a>
      ) : (
        <p className={`text-sm ${muted}`}>Muy pronto anunciaremos la fecha.</p>
      )}
    </div>
  );
}

/** Botón de la tarjeta: lleva a la página de pago (si no hay sesión, primero a crear la cuenta y luego vuelve). */
function CardCta({ href, label, featured }: { href: string; label: string; featured: boolean }) {
  return (
    <Link
      href={href}
      className="group/cta flex w-full items-center justify-between gap-4 rounded-full py-1 font-extrabold focus-visible:outline-2 focus-visible:outline-offset-4"
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={`grid size-11 shrink-0 place-items-center rounded-full transition-transform duration-300 group-hover/cta:-rotate-45 ${featured ? "bg-ink text-paper" : "bg-brand text-on-brand"}`}
      >
        <ArrowRight size={18} />
      </span>
    </Link>
  );
}

function OfferPrice({ offer, currency, featured, muted }: { offer: Offer; currency: string; featured: boolean; muted: string }) {
  return (
    <div>
      {offer.listPrice != null && (
        <p className={`text-base font-bold ${muted}`}>
          <span className="sr-only">Precio normal: </span>
          <s className={`tabular-nums decoration-2 ${featured ? "decoration-ink" : "decoration-brand"}`}>{formatPrice(offer.listPrice, currency)}</s>
        </p>
      )}
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className={`display tabular-nums ${offer.price === 0 ? "text-[2.25rem]" : "text-[2.5rem]"}`}>{formatPrice(offer.price, currency)}</span>
        {offer.note && <span className={`text-sm font-bold ${muted}`}>{offer.note}</span>}
      </p>
    </div>
  );
}

/**
 * Tarjeta de modalidad con el mismo diseño de "Aprende a tu manera" del inicio.
 * Si el curso tiene una sola modalidad, la tarjeta se abre a lo ancho (foto a un lado, detalles al otro).
 */
function OfferCard({
  course,
  offer,
  enrolled,
  photo,
  index,
  wide = false,
}: {
  course: Course;
  offer: Offer;
  enrolled: boolean;
  photo: string;
  index: number;
  wide?: boolean;
}) {
  const featured = offer.recommended || wide;
  const muted = featured ? "text-on-brand/75" : "text-muted";
  const action = enrolled ? (
    <p className={`text-sm font-bold ${muted}`}>Ya estás inscrito en este curso.</p>
  ) : !course.enrollment_open ? (
    <SoonAction course={course} featured={featured} muted={muted} />
  ) : (
    <div className="grid gap-3">
      {offer.price > 0 && <p className={`text-sm ${muted}`}>¿Tienes un cupón? Lo aplicas en el siguiente paso.</p>}
      <CardCta href={enrollHref(course.slug ?? "", offer.key)} label={offer.price === 0 ? "Inscribirme gratis" : "Inscribirme"} featured={featured} />
    </div>
  );
  const benefits = offer.benefits.length > 0 && (
    <ul className={`mt-6 grid flex-1 content-start ${wide ? "gap-3 text-base" : "gap-2.5 text-[15px]"}`}>
      {offer.benefits.map((pt) => (
        <li key={pt} className="flex items-start gap-3">
          <Check size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${featured ? "" : "text-brand"}`} />
          {pt}
        </li>
      ))}
    </ul>
  );

  if (wide) {
    return (
      <article
        style={{ rotate: "-1deg" }}
        className={`${tiltCard} mx-auto grid w-full max-w-5xl border-brand bg-brand text-on-brand focus-within:rotate-0! md:grid-cols-[1fr_1.15fr]`}
      >
        <div className="relative h-56 overflow-hidden sm:h-72 md:h-auto md:min-h-[28rem]">
          <Image src={photo} alt="" fill sizes="(min-width: 768px) 480px, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgb(255_90_0/0.9)_100%)] md:bg-[linear-gradient(90deg,transparent_50%,rgb(255_90_0)_100%)]" />
          <span className="absolute top-4 left-4 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-paper">Única modalidad</span>
        </div>
        <div className="flex flex-col p-7 pt-5 md:p-10">
          <h3 className="display text-[clamp(2rem,4vw,2.75rem)]">{offer.title}</h3>
          <p className={`mt-2 max-w-md text-sm ${muted}`}>{offer.blurb}</p>
          <div className="mt-6">
            <OfferPrice offer={offer} currency={course.currency} featured muted={muted} />
          </div>
          {benefits}
          <div className="mt-auto max-w-sm pt-8">{action}</div>
        </div>
      </article>
    );
  }

  return (
    <li className="shrink-0 snap-center">
      <article
        style={{ rotate: `${[-2, 1.5, -1.5][index % 3]}deg` }}
        className={`${tiltCard} flex h-full w-[18.5rem] flex-col focus-within:rotate-0! sm:w-[21rem] ${featured ? "border-brand bg-brand text-on-brand lg:-translate-y-3" : "bg-surface"}`}
      >
        <div className="relative h-44 shrink-0 overflow-hidden">
          <Image src={photo} alt="" fill sizes="336px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
          <div
            aria-hidden="true"
            className={`absolute inset-0 ${featured ? "bg-[linear-gradient(180deg,transparent_40%,rgb(255_90_0/0.9)_100%)]" : "bg-[linear-gradient(180deg,transparent_40%,rgb(20_20_20/0.9)_100%)]"}`}
          />
          {featured && <span className="absolute top-4 left-4 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-paper">Recomendado</span>}
        </div>
        <div className="flex flex-1 flex-col p-7 pt-5">
          <h3 className="display text-[2rem]">{offer.title}</h3>
          <p className={`mt-2 text-sm ${muted}`}>{offer.blurb}</p>
          <div className="mt-6">
            <OfferPrice offer={offer} currency={course.currency} featured={featured} muted={muted} />
          </div>
          {benefits}
          <div className="mt-auto pt-8">{action}</div>
        </div>
      </article>
    </li>
  );
}

async function Enrollment({ course, offers, photos }: { course: Course; offers: Offer[]; photos: PlanPhotos }) {
  const viewer = await getViewer(course.id);
  return (
    <>
      {viewer.enrolled && (
        <div className="container-page">
          <div className="mt-8 flex flex-col gap-4 rounded-3xl border border-brand/40 bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-bold">Ya estás inscrito en este curso.</p>
            <Link href="/panel" className="btn btn-primary">
              Ir a mi panel
            </Link>
          </div>
        </div>
      )}
      {offers.length === 1 ? (
        <div className="container-page pt-10 pb-6">
          <OfferCard course={course} offer={offers[0]} enrolled={viewer.enrolled} photo={photos[offers[0].key]} index={0} wide />
        </div>
      ) : (
        <ul
          aria-label="Formas de tomar el curso"
          className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-[max(1.25rem,calc((100vw_-_1180px)/2))] pt-6 pb-10 [scrollbar-width:none] md:px-[max(2rem,calc((100vw_-_1180px)/2))] lg:justify-center lg:gap-8 [&::-webkit-scrollbar]:hidden"
        >
          {offers.map((o, i) => (
            <OfferCard key={o.key} course={course} offer={o} enrolled={viewer.enrolled} photo={photos[o.key]} index={i} />
          ))}
        </ul>
      )}
      <div className="container-page">
        {!viewer.userId && (
          <p className="text-sm text-muted">
            ¿Ya tienes cuenta?{" "}
            <Link href={`/login?next=${encodeURIComponent(`/cursos/${course.slug}`)}`} className="font-bold text-paper hover:text-brand">
              Inicia sesión
            </Link>
          </p>
        )}
        {course.enrollment_open && viewer.userId && !viewer.enrolled && offers.some((o) => o.price > 0) && !BUSINESS.paymentsEnabled && (
          <p className="max-w-2xl text-sm text-muted">
            Para las opciones con precio nos escribes, te respondemos con los medios de pago (transferencia o Nequi) y activamos tu curso en cuanto lo confirmemos.
          </p>
        )}
      </div>
    </>
  );
}

/* ───────────────────────── Temario ───────────────────────── */

function Outline({ modules }: { modules: OutlineModule[] }) {
  const total = modules.reduce((s, m) => s + m.lessons.length, 0);
  return (
    <section id="temario" className="scroll-mt-24 border-t border-line bg-ink-soft">
      <div className="container-page grid gap-12 py-20 md:py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
        <div>
          <Eyebrow>Lista de clases</Eyebrow>
          <h2 className="display mt-4 text-[clamp(2.5rem,6vw,4rem)]">El temario, pista por pista</h2>
          <p className="mt-5 text-muted">
            {modules.length} {modules.length === 1 ? "módulo" : "módulos"} · {total} {total === 1 ? "lección" : "lecciones"}
          </p>
          {modules.some((m) => m.lessons.some((l) => l.preview)) && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <span className="grid size-6 place-items-center rounded-full bg-brand text-on-brand">
                <Play size={10} className="fill-current" aria-hidden="true" />
              </span>
              Vista previa gratis
            </p>
          )}
        </div>
        <div className="grid gap-3">
          {modules.map((m, i) => (
            <details key={m.id} open={i === 0} className="group overflow-hidden rounded-3xl border border-line bg-surface open:border-line-strong">
              <summary className="flex cursor-pointer list-none items-center gap-5 p-5 transition-colors hover:bg-surface-2 md:p-6 [&::-webkit-details-marker]:hidden">
                <span className="display text-[2rem] text-brand tabular-nums">{SIDE(i)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold">{m.title}</span>
                  <span className="text-sm text-muted">
                    {m.lessons.length} {m.lessons.length === 1 ? "lección" : "lecciones"}
                  </span>
                </span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong transition-transform group-open:rotate-180">
                  <ChevronDown size={18} aria-hidden="true" />
                </span>
              </summary>
              {m.lessons.length > 0 && (
                <ol className="border-t border-line">
                  {m.lessons.map((l) => (
                    <li key={l.n} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0 md:px-6">
                      <span className="w-6 shrink-0 text-sm font-bold text-muted tabular-nums">{l.n}</span>
                      {l.preview ? (
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-on-brand" aria-label="Vista previa gratis">
                          <Play size={13} className="fill-current" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-muted" aria-hidden="true">
                          <Play size={13} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 font-semibold">{l.title}</span>
                      {l.minutes > 0 && <span className="shrink-0 text-sm text-muted tabular-nums">{minutes(l.minutes)}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function TeacherBlock({ teacher: t }: { teacher: PublicTeacher }) {
  return (
    <section className="min-w-0">
      <Eyebrow>Tu maestro</Eyebrow>
      <Link href={`/maestros/${t.slug}`} className="group mt-5 flex items-center gap-5 rounded-3xl border border-line bg-surface p-6 transition-colors hover:border-line-strong">
        <TeacherAvatar teacher={t} size="size-20" sizes="80px" />
        <div className="min-w-0 flex-1">
          <p className="display flex items-center gap-2 text-[1.6rem] transition-colors group-hover:text-brand">
            <span className="min-w-0 [overflow-wrap:anywhere]">{t.name}</span>
            {t.official_badge && <BadgeCheck size={20} className="shrink-0 text-brand" aria-label="Maestro verificado" />}
          </p>
          <p className="mt-1 text-sm text-muted">{t.specialty || "Maestro de música"}</p>
          <div className="mt-2">
            <Rating teacher={t} />
          </div>
        </div>
        <ArrowUpRight size={20} className="shrink-0 text-muted transition-colors group-hover:text-brand" aria-hidden="true" />
      </Link>
      {t.bio && <p className="mt-4 line-clamp-4 text-paper/85">{t.bio}</p>}
    </section>
  );
}

/* ───────────────────────── Página ───────────────────────── */

async function CourseDetail({ params }: { params: PageProps<"/cursos/[slug]">["params"] }) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) {
    // Enlace viejo con el id del curso (así los tenía la web anterior y quizá Google).
    const moved = await getCourseSlugById(slug);
    if (moved) permanentRedirect(`/cursos/${moved}`);
    notFound();
  }

  const [instruments, enabled, modules, teacherData, { sections }] = await Promise.all([
    getInstruments(),
    getEnabledModalities(),
    getCourseOutline(course.id),
    course.teacher_id ? getPublicTeacher(course.teacher_id) : null,
    getHomepage(),
  ]);
  const photos: PlanPhotos = modalityPhotos(sections.plans.cards);
  const instrument = instrumentOf(course, instruments);
  const landing = LANDINGS.find((l) => l.category === (instrument ? instrument.category : mainCategory(course.category)));
  const label = instrument?.name ?? labelFor.category(course.category);
  const cover = courseImage(course.image_url) ?? instrumentPhoto(instrument) ?? SECTION_DEFAULTS.learn.cards[0].photo;
  const offers = offersOf(course, enabled);
  const prices = offers.map((o) => o.price);
  const lowest = prices.length ? Math.min(...prices) : Number(course.price);
  const from = new Set(prices).size > 1;
  const compare = Number(course.compare_at_price ?? 0);
  const lessonCount = modules.reduce((s, m) => s + m.lessons.length, 0) || course.lessons_count;
  const totalMinutes = modules.flatMap((m) => m.lessons).reduce((s, l) => s + l.minutes, 0);
  const meta = [labelFor.level(course.level), lessonCount ? `${lessonCount} lecciones` : null, totalMinutes ? minutes(totalMinutes) : null].filter(Boolean);
  const facts = [
    { label: "Modalidades", value: offers.map((o) => o.label).join(" · ") || "Muy pronto" },
    { label: "Nivel", value: labelFor.level(course.level) },
    ...(course.duration ? [{ label: "Duración", value: course.duration }] : []),
    ...(lessonCount ? [{ label: "Lecciones", value: String(lessonCount) }] : []),
  ];
  const teacher = teacherData?.teacher ?? null;
  const open = course.enrollment_open;
  const ask = open ? null : askAbout(course);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(courseLd(course, offers))} />

      {/* Portada como carátula de disco, con el vinilo asomando */}
      <div className="container-page pt-8 pb-20 md:pb-28">
        <Link href="/cursos" className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-paper">
          <ArrowLeft size={16} aria-hidden="true" /> Todos los cursos
        </Link>
        <div className="mt-10 grid items-center gap-14 md:grid-cols-[1fr_1.1fr] md:gap-16">
          <div className="relative mx-auto aspect-[100/66] w-[min(100%,32rem)] md:mx-0">
            <div
              aria-hidden="true"
              className="absolute top-[4%] right-0 aspect-square w-[60%] rounded-full border border-line shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] motion-safe:animate-[spin_12s_linear_infinite]"
              style={{
                background:
                  "radial-gradient(circle, var(--color-ink) 0 2%, var(--color-brand) 2.5% 22%, #111 22.5% 24%, transparent 24.5%), conic-gradient(from 30deg, rgb(255 255 255/0.10), transparent 15%, transparent 50%, rgb(255 255 255/0.10) 55%, transparent 70%), repeating-radial-gradient(circle, #141414 0 2px, #222 2px 4px)",
              }}
            />
            <div className="absolute top-[2%] left-0 aspect-square w-[60%] -rotate-3 overflow-hidden rounded-2xl border border-line shadow-[0_40px_80px_-30px_rgb(0_0_0/0.95)]">
              <Image src={cover} alt="" fill priority sizes="(min-width: 768px) 300px, 60vw" className="object-cover" />
              <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-ink/75 py-1.5 pr-3.5 pl-1.5 text-paper backdrop-blur-md">
                <BrandMark className="size-6" />
                <Wordmark className="h-[10px]" />
                <span className="sr-only">ADN Music</span>
              </span>
            </div>
          </div>

          <div className="animate-rise">
            {landing ? (
              <Link href={`/clases/${landing.slug}`} className="text-xs font-extrabold tracking-[0.16em] text-brand uppercase hover:underline">
                Curso · {label}
              </Link>
            ) : (
              <Eyebrow>Curso · {label}</Eyebrow>
            )}
            <h1 className="display mt-4 text-[clamp(3rem,8vw,6.5rem)]">{course.title}</h1>
            <p className="mt-4 text-sm font-bold text-muted">{meta.join("  ·  ")}</p>
            {!open && <SoonBadge className="mt-5" />}
            {course.short_description && <p className="mt-6 max-w-lg text-lg text-paper/85">{course.short_description}</p>}
            <div className="mt-8 flex flex-wrap items-end gap-x-8 gap-y-5">
              {offers.length > 0 && (
                <div>
                  {from && <p className="text-xs font-extrabold tracking-[0.16em] text-muted uppercase">Desde</p>}
                  <p className="display text-[2.75rem] tabular-nums">{formatPrice(lowest, course.currency)}</p>
                  {compare > lowest && (
                    <p className="mt-1 text-sm text-muted">
                      Antes <s>{formatPrice(compare, course.currency)}</s>
                    </p>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                {offers.length > 0 && (
                  <a href="#inscripcion" className="btn btn-primary">
                    {offers.length > 1 ? "Ver opciones" : open ? "Inscribirme" : "Ver detalles"}
                  </a>
                )}
                {modules.length > 0 && (
                  <a href="#temario" className="btn btn-ghost">
                    <ListMusic size={16} aria-hidden="true" /> Ver temario
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <section id="inscripcion" className="scroll-mt-24 pb-20 md:pb-28" aria-labelledby="t-inscripcion">
        <div className="container-page flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <Eyebrow>Inscripción</Eyebrow>
            <h2 id="t-inscripcion" className="display mt-4 text-[clamp(2.5rem,6vw,4rem)]">
              {offers.length > 1 ? "Elige cómo aprender" : "Cómo vas a aprender"}
            </h2>
          </div>
          {offers.length > 0 && (
            <p className="max-w-sm text-muted md:text-right">
              {!open
                ? "Las inscripciones abren pronto. Mientras tanto, mira las opciones y sus precios."
                : offers.some((o) => o.price > 0) ? "Si tienes un cupón de descuento, lo aplicas en la tarjeta y ves el total al instante." : "Inscríbete gratis con tu cuenta de ADN Music."}
            </p>
          )}
        </div>
        {offers.length ? (
          <Suspense fallback={<div className="container-page"><div className="mt-10 h-[34rem] animate-pulse rounded-[28px] bg-surface" /></div>}>
            <Enrollment course={course} offers={offers} photos={photos} />
          </Suspense>
        ) : (
          <div className="container-page">
            <p className="mt-6 max-w-xl rounded-3xl border border-dashed border-line-strong p-6 text-muted">Las inscripciones para este curso abren muy pronto.</p>
          </div>
        )}
      </section>

      {modules.length > 0 && <Outline modules={modules} />}

      <section className="container-page grid gap-16 py-20 md:py-24 lg:grid-cols-[1.2fr_1fr]">
        <div className="min-w-0">
          <Eyebrow>Sobre el curso</Eyebrow>
          <p className="mt-5 max-w-2xl text-[18px] leading-relaxed whitespace-pre-line text-paper/90">{course.description}</p>
          <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-8 text-sm">
            {facts.map(({ label, value }) => (
              <div key={label}>
                <dt className="text-xs font-bold tracking-[0.12em] text-muted uppercase">{label}</dt>
                <dd className="mt-1 font-extrabold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {teacher && <TeacherBlock teacher={teacher} />}
      </section>

      {/* Boleta para cerrar */}
      {offers.length > 0 && (
        <div className="container-page pb-24">
          <div className="relative grid overflow-hidden rounded-[28px] bg-brand text-on-brand md:grid-cols-[1fr_auto]">
            <div className="p-8 md:p-10">
              <p className="text-xs font-extrabold tracking-[0.16em] uppercase opacity-70">Tu entrada</p>
              <p className="display mt-3 text-[clamp(2rem,5vw,3.25rem)]">{course.title}</p>
              <p className="mt-2 font-bold opacity-80">
                {label} · {offers.map((o) => o.label).join(" · ")}
              </p>
            </div>
            <div className="relative flex flex-col justify-center gap-4 border-t-2 border-dashed border-on-brand/30 p-8 md:min-w-72 md:border-t-0 md:border-l-2 md:p-10">
              <span aria-hidden="true" className="absolute -top-4 -left-4 hidden size-8 rounded-full bg-ink md:block" />
              <span aria-hidden="true" className="absolute -bottom-4 -left-4 hidden size-8 rounded-full bg-ink md:block" />
              <p className="display text-[2.25rem] tabular-nums">
                {from && <span className="mr-2 align-middle text-sm tracking-[0.16em]">Desde</span>}
                {formatPrice(lowest, course.currency)}
              </p>
              {open ? (
                <a href="#inscripcion" className="btn bg-ink text-paper hover:bg-surface-2">
                  Inscribirme <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              ) : (
                <>
                  <p className="font-extrabold">Inscripciones pronto</p>
                  {ask && (
                    <a href={ask.href} target="_blank" rel="noopener noreferrer" className="btn bg-ink text-paper hover:bg-surface-2">
                      {ask.label} <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function CoursePage({ params }: PageProps<"/cursos/[slug]">) {
  return (
    <>
      <SiteHeader />
      {/* overflow-x-clip: el vinilo gira y sus esquinas no deben empujar la página hacia los lados en el celular */}
      <main id="contenido" className="overflow-x-clip">
        <Suspense fallback={<div className="container-page mt-12 h-96 animate-pulse rounded-3xl bg-surface" />}>
          <CourseDetail params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

import type { Metadata } from "next";
import { alternates, openGraph } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, BadgeCheck, MessageCircle, Star } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CourseCard } from "@/components/catalog/course-card";
import { Rating, TeacherAvatar } from "@/components/teachers/teacher-card";
import { getPublicTeacher, type PublicReview, type PublicTeacher } from "@/lib/teachers-public";
import { BUSINESS, whatsappLink } from "@/lib/business";
import { SITE_URL } from "@/lib/env";

export async function generateMetadata({ params }: PageProps<"/maestros/[id]">): Promise<Metadata> {
  const { id } = await params;
  const data = await getPublicTeacher(id);
  if (!data) return { title: "Maestro no encontrado" };
  const { teacher } = data;
  const title = `${teacher.name} · Maestro`;
  const description = teacher.bio?.slice(0, 160) || `Conoce a ${teacher.name} y aprende música con ADN Music.`;
  return {
    title,
    description,
    alternates: alternates(`/maestros/${teacher.id}`),
    openGraph: openGraph({ title, description, type: "profile", url: `/maestros/${teacher.id}` }),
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
    url: `${SITE_URL}/maestros/${teacher.id}`,
    worksFor: { "@type": "Organization", name: BUSINESS.brand, url: SITE_URL },
    aggregateRating: count
      ? { "@type": "AggregateRating", ratingValue: Number(teacher.rating_average ?? 0).toFixed(1), reviewCount: count }
      : undefined,
  }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

/** Mientras no existan las clases personalizadas con pago en línea, se piden por WhatsApp. */
function PrivateClassCta({ teacher }: { teacher: PublicTeacher }) {
  const href =
    whatsappLink(`Hola, quiero una clase personalizada con ${teacher.name}. Me interesa trabajar: `) ??
    (BUSINESS.email
      ? `mailto:${BUSINESS.email}?subject=${encodeURIComponent(`Clase personalizada con ${teacher.name}`)}`
      : null);
  return (
    <div className="rounded-3xl border border-line bg-surface p-7">
      <h2 className="display text-[1.75rem]">Clase a tu medida</h2>
      <p className="mt-3 text-sm text-muted">
        Cuéntanos qué quieres trabajar, tu nivel y tu horario. Te confirmamos disponibilidad y precio antes de cualquier pago.
      </p>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-6 w-full">
          <MessageCircle size={18} aria-hidden="true" /> Pedir clase por WhatsApp
        </a>
      ) : (
        <p className="mt-6 rounded-xl border border-line p-3 text-sm text-muted">Las clases personalizadas abren muy pronto.</p>
      )}
    </div>
  );
}

function ReviewCard({ review }: { review: PublicReview }) {
  return (
    <figure className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-7">
      <div className="flex gap-0.5" role="img" aria-label={`${review.stars} de 5 estrellas`}>
        {Array.from({ length: 5 }, (_, i) => (
          <Star key={i} size={16} aria-hidden="true" className={i < review.stars ? "fill-brand text-brand" : "text-line-strong"} />
        ))}
      </div>
      <blockquote className="text-paper/90">“{review.comment || "Una experiencia que dejó huella."}”</blockquote>
      <figcaption className="mt-auto text-sm text-muted">
        {review.is_official ? review.official_author_name || BUSINESS.brand : "Estudiante de ADN Music"}
        <span className="ml-2 text-xs text-muted-2">{review.is_official ? "Reseña oficial" : "Reseña verificada"}</span>
      </figcaption>
    </figure>
  );
}

async function TeacherDetail({ params }: { params: PageProps<"/maestros/[id]">["params"] }) {
  const { id } = await params;
  const data = await getPublicTeacher(id);
  if (!data) notFound();
  const { teacher, courses, reviews } = data;

  return (
    <>
      <PersonJsonLd teacher={teacher} />
      <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
        <div>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <TeacherAvatar teacher={teacher} size="size-28 md:size-36" sizes="144px" priority />
            <div>
              <p className="text-sm font-bold text-brand">{teacher.specialty || "Maestro de música"}</p>
              <h1 className="display mt-2 text-[clamp(2.25rem,6.5vw,4.5rem)]">{teacher.name}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Rating teacher={teacher} />
                {teacher.official_badge && (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-brand">
                    <BadgeCheck size={16} aria-hidden="true" /> {teacher.official_badge_label || "Verificado por ADN Music"}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="mt-10 max-w-2xl whitespace-pre-line text-[17px] leading-relaxed text-paper/90">
            {teacher.bio || "Un maestro preparado para acompañarte en tu recorrido musical."}
          </div>
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <PrivateClassCta teacher={teacher} />
        </aside>
      </div>

      <section className="mt-24" aria-labelledby="t-cursos">
        <h2 id="t-cursos" className="display text-[clamp(1.8rem,4.5vw,3rem)]">Sus cursos</h2>
        {courses.length ? (
          <div className="mt-10 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        ) : (
          <p className="mt-6 text-muted">
            Todavía no tiene cursos publicados.{" "}
            <Link href="/cursos" className="font-bold text-paper hover:text-brand">
              Ver todo el catálogo
            </Link>
          </p>
        )}
      </section>

      <section className="mt-24" aria-labelledby="t-resenas">
        <h2 id="t-resenas" className="display text-[clamp(1.8rem,4.5vw,3rem)]">Lo que dicen sus estudiantes</h2>
        {reviews.length ? (
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        ) : (
          <p className="mt-6 max-w-xl text-muted">
            Las reseñas aparecen cuando sus estudiantes terminan un curso y el equipo de ADN Music las aprueba.
          </p>
        )}
      </section>
    </>
  );
}

export default function TeacherPage({ params }: PageProps<"/maestros/[id]">) {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="container-page pt-8 pb-24 md:pt-12 md:pb-32">
        <Link href="/maestros" className="mb-10 inline-flex items-center gap-2 text-sm text-muted hover:text-paper">
          <ArrowLeft size={16} aria-hidden="true" /> Todos los maestros
        </Link>
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
          <TeacherDetail params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

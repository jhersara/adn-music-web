import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CalendarClock, Layers, MessageCircle, PlayCircle, Radio } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CourseCover, courseImage } from "@/components/catalog/course-card";
import { alternates, jsonLd, openGraph, SITE_URL } from "@/lib/seo";
import { LANDINGS } from "@/lib/landings";
import { getInstruments, instrumentOf } from "@/lib/instruments";
import { CheckoutForm } from "@/components/catalog/checkout-form";
import { type Course, formatPrice, getCourseBySlug, getCourseSlugById, labelFor } from "@/lib/courses";
import { createClient } from "@/lib/supabase/server";
import { BUSINESS, whatsappLink } from "@/lib/business";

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
    openGraph: openGraph({
      title: `${course.title} | ADN Music`,
      description,
      url: `/cursos/${course.slug}`,
      ...(image ? { images: [{ url: image, alt: course.title }] } : {}),
    }),
  };
}

/** Ficha del curso para Google (resultados enriquecidos de cursos). */
function courseLd(course: Course) {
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
    offers: {
      "@type": "Offer",
      category: Number(course.price) === 0 ? "Free" : "Paid",
      price: Number(course.price),
      priceCurrency: course.currency,
      url,
      availability: "https://schema.org/InStock",
    },
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: "Online",
    },
  };
}

/** Acción principal. Sin sesión: crear cuenta y volver aquí. Con sesión: pagar, inscribirse gratis o escribir por WhatsApp. */
async function EnrollAction({ course }: { course: Course }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const back = `/cursos/${course.slug}`;

  if (!userId) {
    return (
      <div className="grid gap-3">
        <Link href={`/registro?next=${encodeURIComponent(back)}`} className="btn btn-primary">
          Inscribirme
        </Link>
        <p className="text-sm text-muted">
          ¿Ya tienes cuenta?{" "}
          <Link href={`/login?next=${encodeURIComponent(back)}`} className="font-bold text-paper hover:text-brand">
            Inicia sesión
          </Link>
        </p>
      </div>
    );
  }

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id,status")
    .eq("course_id", course.id)
    .eq("student_id", userId)
    .maybeSingle();

  if (enrollment && enrollment.status !== "cancelled") {
    return (
      <Link href="/panel" className="btn btn-primary">
        Ir a mi panel
      </Link>
    );
  }

  const free = Number(course.price) <= 0;
  if (!free && !BUSINESS.paymentsEnabled) return <WhatsAppEnroll course={course} />;
  return <CheckoutForm courseId={course.id} slug={course.slug ?? ""} free={free} />;
}

/** Mientras no haya pasarela de pago: el estudiante escribe por WhatsApp y el administrador lo inscribe desde el panel. */
function WhatsAppEnroll({ course }: { course: Course }) {
  const price = formatPrice(course.price, course.currency);
  const href = whatsappLink(
    `Hola, quiero inscribirme en el curso "${course.title}" (${price}). Mi correo de la cuenta en ADN Music es: `,
  );
  const mail = BUSINESS.email
    ? `mailto:${BUSINESS.email}?subject=${encodeURIComponent(`Inscripción: ${course.title}`)}`
    : null;
  const target = href ?? mail;

  return (
    <div className="grid gap-3">
      {target ? (
        <a href={target} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <MessageCircle size={18} aria-hidden="true" /> Inscribirme por WhatsApp
        </a>
      ) : (
        <p className="rounded-xl border border-line p-3 text-sm text-muted">Las inscripciones abren muy pronto.</p>
      )}
      <p className="text-sm text-muted">
        Te respondemos con los medios de pago (transferencia o Nequi) y activamos tu curso en cuanto lo confirmemos.
      </p>
    </div>
  );
}

async function CourseDetail({ params }: { params: PageProps<"/cursos/[slug]">["params"] }) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) {
    // Enlace viejo con el id del curso (así los tenía la web anterior y quizá Google).
    const moved = await getCourseSlugById(slug);
    if (moved) permanentRedirect(`/cursos/${moved}`);
    notFound();
  }

  const instrument = instrumentOf(course, await getInstruments());
  const landing = LANDINGS.find((l) => l.category === (instrument ? instrument.category : course.category));
  const label = instrument?.name ?? labelFor.category(course.category);
  const facts = [
    { icon: course.mode === "recorded" ? PlayCircle : Radio, label: "Formato", value: labelFor.mode(course.mode) },
    { icon: Layers, label: "Nivel", value: labelFor.level(course.level) },
    ...(course.duration ? [{ icon: CalendarClock, label: "Duración", value: course.duration }] : []),
    ...(course.lessons_count ? [{ icon: PlayCircle, label: "Lecciones", value: String(course.lessons_count) }] : []),
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(courseLd(course))} />
      <div>
        {landing ? (
          <Link href={`/clases/${landing.slug}`} className="text-sm font-bold text-brand hover:underline">
            {label}
          </Link>
        ) : (
          <p className="text-sm font-bold text-brand">{label}</p>
        )}
        <h1 className="display mt-3 text-[clamp(2.25rem,6.5vw,4.5rem)]">{course.title}</h1>
        {course.short_description && <p className="mt-6 max-w-2xl text-lg text-muted">{course.short_description}</p>}
        <div className="mt-10">
          <CourseCover course={course} sizes="(min-width: 1024px) 680px, 100vw" priority />
        </div>
        <div className="mt-12 max-w-2xl whitespace-pre-line text-[17px] leading-relaxed text-paper/90">{course.description}</div>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-3xl border border-line bg-surface p-7">
          <p className="display text-[2.5rem] tabular-nums">{formatPrice(course.price, course.currency)}</p>
          {course.compare_at_price && (
            <p className="mt-1 text-sm text-muted">
              Antes <s>{formatPrice(course.compare_at_price, course.currency)}</s>
            </p>
          )}
          <dl className="my-7 grid gap-4 border-y border-line py-6">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 text-sm">
                <Icon size={18} className="shrink-0 text-brand" aria-hidden="true" />
                <dt className="text-muted">{label}</dt>
                <dd className="ml-auto font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <Suspense fallback={<div className="h-12 animate-pulse rounded-full bg-surface-2" />}>
            <EnrollAction course={course} />
          </Suspense>
        </div>
      </aside>
    </div>
  );
}

export default function CoursePage({ params }: PageProps<"/cursos/[slug]">) {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="container-page pt-8 pb-24 md:pt-12 md:pb-32">
        <Link href="/cursos" className="mb-10 inline-flex items-center gap-2 text-sm text-muted hover:text-paper">
          <ArrowLeft size={16} aria-hidden="true" /> Todos los cursos
        </Link>
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
          <CourseDetail params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

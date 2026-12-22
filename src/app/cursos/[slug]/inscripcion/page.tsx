import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Check, CircleCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { courseImage } from "@/components/catalog/course-card";
import { OfferBuy } from "@/components/catalog/offer-buy";
import { SubscribeForm } from "@/components/subscription/subscribe-form";
import { Eyebrow } from "@/components/home/sections";
import { formatPrice, getCourseBySlug, getEnabledModalities } from "@/lib/courses";
import { getInstruments, instrumentOf, instrumentPhoto } from "@/lib/instruments";
import { type ModalityKey, offersOf } from "@/lib/modalities";
import { buyMode, enrollHref, modalityPhotos } from "@/lib/enroll";
import { getHomepage } from "@/lib/homepage";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import { createClient } from "@/lib/supabase/server";
import { longDay, nextMonth, todayInColombia } from "@/lib/subscriptions";

export const metadata: Metadata = { title: "Inscripción", robots: { index: false, follow: false } };

const KEYS: ModalityKey[] = ["recorded", "private", "group"];

function Steps() {
  const steps = ["Tu cuenta", "Modalidad", "Pago"];
  return (
    <ol className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-bold" aria-label="Pasos de la inscripción">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-3">
          <span className={`flex items-center gap-2 ${i === 0 ? "text-muted" : "text-paper"}`}>
            {i === 0 ? (
              <CircleCheck size={18} aria-hidden="true" className="text-brand" />
            ) : (
              <span aria-hidden="true" className="grid size-[18px] place-items-center rounded-full bg-brand text-[11px] text-on-brand">
                {i + 1}
              </span>
            )}
            {s}
            {i === 0 && <span className="sr-only">(listo)</span>}
          </span>
          {i < steps.length - 1 && <span aria-hidden="true" className="h-px w-6 bg-line-strong" />}
        </li>
      ))}
    </ol>
  );
}

async function Checkout({ params, searchParams }: PageProps<"/cursos/[slug]/inscripcion">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const course = await getCourseBySlug(slug);
  if (!course?.slug) notFound();

  const [enabled, instruments, { sections }] = await Promise.all([getEnabledModalities(), getInstruments(), getHomepage()]);
  const offers = offersOf(course, enabled);
  // Sin modalidades o con las inscripciones cerradas no hay nada que confirmar.
  if (!offers.length || !course.enrollment_open) redirect(`/cursos/${course.slug}#inscripcion`);

  const wanted = typeof query.modalidad === "string" && KEYS.includes(query.modalidad as ModalityKey) ? (query.modalidad as ModalityKey) : null;
  const offer = offers.find((o) => o.key === wanted) ?? offers.find((o) => o.recommended) ?? offers[0];
  const here = enrollHref(course.slug, offer.key);

  // Sin sesión: primero crea la cuenta (o entra) y vuelve justo aquí, con la misma modalidad elegida.
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect(`/registro?next=${encodeURIComponent(here)}`);
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;

  const mode = buyMode(offer);
  const [{ data: enrollment }, { data: subscription }, { data: group }] = await Promise.all([
    supabase.from("enrollments").select("status").eq("course_id", course.id).eq("student_id", userId).maybeSingle(),
    supabase.from("subscriptions").select("status").eq("course_id", course.id).eq("student_id", userId).neq("status", "cancelled").maybeSingle(),
    supabase.from("courses").select("group_started_on").eq("id", course.id).maybeSingle(),
  ]);
  const paused = enrollment?.status === "paused";
  const reserved = subscription?.status === "waiting";
  const enrolled = Boolean(enrollment && enrollment.status !== "cancelled") || reserved;
  // Grupo sin abrir: se aparta el cupo y no se cobra nada hoy.
  const waiting = offer.key === "group" && !group?.group_started_on;

  const photos = modalityPhotos(sections.plans.cards);
  const cover = courseImage(course.image_url) ?? instrumentPhoto(instrumentOf(course, instruments)) ?? SECTION_DEFAULTS.learn.cards[0].photo;

  return (
    <div className="container-page pt-8 pb-24">
      <Link href={`/cursos/${course.slug}#inscripcion`} className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-paper">
        <ArrowLeft size={16} aria-hidden="true" /> Volver al curso
      </Link>
      <div className="mt-8">
        <Eyebrow>Inscripción</Eyebrow>
        <h1 className="display mt-4 text-[clamp(2.25rem,6vw,3.75rem)]">Confirma tu inscripción</h1>
        <Steps />
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        <div className="grid gap-8">
          <div className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-4">
            <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl sm:size-24">
              <Image src={cover} alt="" fill sizes="96px" className="object-cover" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold tracking-[0.16em] text-brand uppercase">Curso</p>
              <p className="display mt-1 text-[1.5rem] leading-tight sm:text-[1.75rem]">{course.title}</p>
            </div>
          </div>

          <section aria-labelledby="t-modalidad">
            <h2 id="t-modalidad" className="text-lg font-extrabold">
              {offers.length > 1 ? "Elige la modalidad" : "Modalidad"}
            </h2>
            <ul className="mt-4 grid gap-3">
              {offers.map((o) => {
                const active = o.key === offer.key;
                return (
                  <li key={o.key}>
                    <Link
                      href={enrollHref(course.slug!, o.key)}
                      replace
                      scroll={false}
                      aria-current={active ? "true" : undefined}
                      className={`flex items-center gap-4 rounded-2xl border p-3 pr-5 transition-colors ${
                        active ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong"
                      }`}
                    >
                      <span className="relative size-14 shrink-0 overflow-hidden rounded-xl">
                        <Image src={photos[o.key]} alt="" fill sizes="56px" className="object-cover" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-extrabold">{o.title}</span>
                        <span className="block truncate text-sm text-muted">{o.blurb}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        {o.listPrice != null && <s className="block text-xs text-muted tabular-nums decoration-brand">{formatPrice(o.listPrice, course.currency)}</s>}
                        <span className="font-extrabold tabular-nums">{formatPrice(o.price, course.currency)}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${active ? "border-brand bg-brand text-on-brand" : "border-line-strong"}`}
                      >
                        {active && <Check size={12} strokeWidth={3} />}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          {offer.benefits.length > 0 && (
            <section aria-labelledby="t-incluye">
              <h2 id="t-incluye" className="text-lg font-extrabold">
                Qué incluye
              </h2>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {offer.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3 text-[15px]">
                    <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
                    {b}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside aria-labelledby="t-resumen" className="rounded-[28px] border border-line bg-surface p-6 sm:p-8 lg:sticky lg:top-24">
          <h2 id="t-resumen" className="text-lg font-extrabold">
            Resumen
          </h2>
          <dl className="mt-5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[15px]">
            <dt className="text-muted">Modalidad</dt>
            <dd className="text-right font-bold">{offer.title}</dd>
            {offer.note && (
              <>
                <dt className="text-muted">Detalle</dt>
                <dd className="text-right">{offer.note}</dd>
              </>
            )}
            {offer.listPrice != null && (
              <>
                <dt className="text-muted">Precio normal</dt>
                <dd className="text-right">
                  <s className="tabular-nums decoration-brand decoration-2">{formatPrice(offer.listPrice, course.currency)}</s>
                </dd>
              </>
            )}
          </dl>
          <p className="mt-5 flex items-baseline justify-between gap-4 border-t border-line pt-5">
            <span className="font-extrabold">{mode.kind === "subscription" ? "Cada mes" : "Total"}</span>
            <span className="display text-[2.25rem] tabular-nums">{formatPrice(offer.price, course.currency)}</span>
          </p>

          <div className="mt-6">
            {enrolled ? (
              <div className="grid gap-4">
                <p className="rounded-2xl border border-brand/40 bg-brand-soft p-4 font-bold">
                  {paused ? "Tu acceso a este curso está en pausa." : reserved ? "Ya apartaste tu cupo en este curso." : "Ya estás inscrito en este curso."}
                </p>
                <Link href={paused || reserved ? "/panel/suscripcion" : "/panel"} className="btn btn-primary">
                  {paused || reserved ? "Ver mi suscripción" : "Ir a mi panel"}
                </Link>
              </div>
            ) : mode.kind === "subscription" && offer.key !== "recorded" ? (
              <SubscribeForm
                key={offer.key}
                courseId={course.id}
                slug={course.slug}
                modality={offer.key}
                price={offer.price}
                waiting={waiting}
                nextCharge={longDay(nextMonth(todayInColombia()))}
              />
            ) : (
              <OfferBuy
                key={offer.key}
                courseId={course.id}
                slug={course.slug}
                modality={offer.key}
                courseTitle={course.title}
                offerTitle={offer.title}
                price={offer.price}
                currency={course.currency}
                featured={false}
                mode={mode}
              />
            )}
          </div>
          {email && (
            <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
              Te inscribes con <strong className="break-all text-paper">{email}</strong>
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function InscripcionPage(props: PageProps<"/cursos/[slug]/inscripcion">) {
  return (
    <>
      <SiteHeader />
      <main id="contenido">
        <Suspense fallback={<div className="container-page mt-12 h-[32rem] animate-pulse rounded-3xl bg-surface" />}>
          <Checkout {...props} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

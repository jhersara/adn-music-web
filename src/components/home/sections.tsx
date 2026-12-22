import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, Quote } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { courseImage, SoonBadge } from "@/components/catalog/course-card";
import { ScrollRow } from "@/components/home/scroll-row";
import AnimatedContent from "@/components/react-bits/AnimatedContent";
import { type Course, courseLabel, formatPrice, getEnabledModalities, labelFor, modalityLine } from "@/lib/courses";
import { getInstruments, instrumentOf, instrumentPhoto } from "@/lib/instruments";
import { SECTION_DEFAULTS, type HomeSections, type PlanCard } from "@/lib/home-sections";
import { safeHref } from "@/lib/homepage";
import { initials, type PublicTeacher } from "@/lib/teachers-public";

/** Foto de apoyo según el instrumento, para cursos que aún no tienen portada. */
const BY_CATEGORY: Record<string, string> = {
  voice: SECTION_DEFAULTS.learn.cards[0].photo,
  vocal_technique: SECTION_DEFAULTS.learn.cards[1].photo,
  piano: SECTION_DEFAULTS.learn.cards[2].photo,
  guitar: SECTION_DEFAULTS.learn.cards[3].photo,
  sheet_music: SECTION_DEFAULTS.learn.cards[4].photo,
  theory: SECTION_DEFAULTS.learn.cards[5].photo,
};

/** Inclinación de cada tarjeta, para que la fila se vea "suelta" y no de cuadrícula. */
const TILT = [-3, 2.5, -1.5, 3, -2.5, 1.5];

export function Eyebrow({ children, className = "text-brand" }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return <p className={`text-xs font-extrabold tracking-[0.16em] uppercase ${className}`}>{children}</p>;
}

/** Botón redondo naranja con flecha que gira al pasar el cursor. */
export function ArrowDot({ className = "bg-brand text-on-brand" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-full transition-transform duration-300 group-hover:-rotate-45 ${className}`}>
      <ArrowRight size={18} />
    </span>
  );
}

export const tiltCard =
  "group relative block overflow-hidden rounded-[28px] border border-line shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] transition-[rotate,translate] duration-500 ease-out hover:-translate-y-2 hover:rotate-0! focus-visible:rotate-0!";

/** Encabezado de sección: etiqueta naranja, título animado y texto de apoyo opcional. */
function Head({ eyebrow, title, body, aside }: { eyebrow: string; title: ReactNode; body?: string; aside?: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <div className={eyebrow ? "mt-4" : ""}>{title}</div>
      </div>
      {aside ?? (body ? <p className="max-w-sm text-muted">{body}</p> : null)}
    </div>
  );
}

/* ───────────────────────── Lo que puedes aprender ───────────────────────── */

export function LearnCarousel({ content, title }: { content: HomeSections["learn"]; title: ReactNode }) {
  const cards = content.cards.filter((c) => c.visible && c.name.trim());
  if (!cards.length) return null;
  return (
    <section className="py-24 md:py-32" aria-labelledby="t-instrumentos">
      <div className="container-page">
        <Head eyebrow={content.eyebrow} title={title} body={content.body} />
      </div>
      <ScrollRow label={content.eyebrow || "Áreas de estudio"} className="mt-10">
        {cards.map((l, i) => (
          <li key={`${l.name}-${i}`} className="shrink-0 snap-start">
            <Link href={safeHref(l.href)} style={{ rotate: `${TILT[i % TILT.length]}deg` }} className={`${tiltCard} h-[26rem] w-[17rem] sm:w-[19rem]`}>
              <Image src={l.photo} alt="" fill sizes="304px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,rgb(7_7_7/0.92)_100%)]" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6">
                <div>
                  <p className="display text-[2rem]">{l.name}</p>
                  {l.note && <p className="mt-1 text-sm text-paper/75">{l.note}</p>}
                </div>
                <ArrowDot />
              </div>
            </Link>
          </li>
        ))}
      </ScrollRow>
    </section>
  );
}

/* ───────────────────────── Empieza por aquí ───────────────────────── */

function priceLabel(c: Course) {
  return Number(c.price) === 0 ? "Gratis" : formatPrice(Number(c.price), c.currency);
}

export async function FeaturedCourses({ courses, content, title }: { courses: Course[]; content: HomeSections["courses"]; title: ReactNode }) {
  if (!courses.length) return null;
  const [instruments, enabled] = await Promise.all([getInstruments(), getEnabledModalities()]);
  const free = 3 - courses.length;
  return (
    <section className="container-page pb-24 md:pb-32" aria-labelledby="t-destacados">
      <Head
        eyebrow={content.eyebrow}
        title={title}
        aside={
          <div className="grid gap-3 md:justify-items-end">
            {content.body && <p className="max-w-sm text-muted md:text-right">{content.body}</p>}
            <Link href="/cursos" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-brand hover:underline">
              Ver todo el catálogo <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        }
      />
      <AnimatedContent as="ul" distance={40} duration={0.8} ease="expo.out" stagger={0.1} threshold={0.15} className="mt-12 grid gap-x-6 gap-y-12 md:grid-cols-3">
        {courses.map((c) => {
          const compare = Number(c.compare_at_price ?? 0);
          return (
            <li key={c.id}>
              <Link href={c.slug ? `/cursos/${c.slug}` : "/cursos"} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-surface">
                  <Image
                    src={courseImage(c.image_url) ?? instrumentPhoto(instrumentOf(c, instruments)) ?? BY_CATEGORY[c.category] ?? BY_CATEGORY.voice}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 380px, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  {modalityLine(c, enabled) && (
                    <span className="absolute top-4 left-4 rounded-full bg-ink/80 px-3 py-1.5 text-xs font-bold backdrop-blur">{modalityLine(c, enabled)}</span>
                  )}
                  {!c.enrollment_open && <SoonBadge className="absolute bottom-4 left-4" />}
                </div>
                <div className="mt-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold text-muted uppercase">
                      {courseLabel(c, instruments)} · {labelFor.level(c.level)}
                    </p>
                    <h3 className="display mt-2 text-[1.75rem] leading-[0.95] transition-colors group-hover:text-brand">{c.title}</h3>
                    <p className="mt-2 flex items-baseline gap-2 font-bold">
                      {priceLabel(c)}
                      {compare > Number(c.price) && <s className="text-sm font-semibold text-muted">{formatPrice(compare, c.currency)}</s>}
                    </p>
                  </div>
                  <ArrowDot />
                </div>
              </Link>
            </li>
          );
        })}
        {free > 0 && (
          <li className={free === 2 ? "md:col-span-2" : ""}>
            <Link
              href="/cursos"
              className="group flex h-full min-h-64 flex-col justify-between gap-10 rounded-[28px] border border-dashed border-line-strong p-8 transition-colors hover:border-brand"
            >
              <BrandMark className="size-12 text-brand" />
              <div className="flex items-end justify-between gap-6">
                <div>
                  <p className="display text-[clamp(1.75rem,3.5vw,2.75rem)]">Más cursos muy pronto.</p>
                  <p className="mt-3 max-w-sm text-muted">Mientras tanto, mira todo lo que ya puedes empezar hoy.</p>
                </div>
                <ArrowDot />
              </div>
            </Link>
          </li>
        )}
      </AnimatedContent>
    </section>
  );
}

/* ───────────────────────── Formas de aprender (precios) ───────────────────────── */

/** Precio a mostrar: el que escribió el administrador o, si lo dejó vacío, el más bajo de los cursos de ese tipo. */
function planPrice(card: PlanCard, courses: Course[]) {
  if (card.price.trim()) return { price: card.price.trim(), from: false, per: card.per.trim() };
  const modes = card.mode === "recorded" ? ["recorded"] : card.mode === "live" ? ["live", "hybrid"] : [];
  const list = courses.filter((c) => modes.includes(c.mode));
  if (!list.length) return { price: "Muy pronto", from: false, per: "" };
  const min = list.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
  if (Number(min.price) === 0) return { price: "Gratis", from: false, per: card.per.trim() || "para empezar" };
  return { price: formatPrice(Number(min.price), min.currency), from: true, per: card.per.trim() };
}

export function PlansCarousel({ content, courses, fallbackHref, title }: { content: HomeSections["plans"]; courses: Course[]; fallbackHref: string; title: ReactNode }) {
  const cards = content.cards.filter((c) => c.visible && c.name.trim());
  if (!cards.length) return null;
  return (
    <section id="planes" className="scroll-mt-20 py-24 md:py-32" aria-labelledby="t-planes">
      <div className="container-page">
        <Head
          eyebrow={content.eyebrow}
          title={title}
          body={content.body}
        />
      </div>
      <AnimatedContent
        as="ul"
        aria-label={content.eyebrow || "Formas de aprender"}
        distance={70}
        rotate={-5}
        duration={0.9}
        ease="expo.out"
        stagger={0.1}
        threshold={0.1}
        className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-[max(1.25rem,calc((100vw_-_1180px)/2))] pt-6 pb-10 [scrollbar-width:none] md:px-[max(2rem,calc((100vw_-_1180px)/2))] lg:justify-center lg:gap-8 [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((p, i) => {
          const price = planPrice(p, courses);
          const muted = p.featured ? "text-on-brand/75" : "text-muted";
          const points = p.points.split("\n").map((x) => x.trim()).filter(Boolean);
          return (
            <li key={`${p.name}-${i}`} className="shrink-0 snap-center">
              <Link
                href={p.href.trim() ? safeHref(p.href) : fallbackHref}
                style={{ rotate: `${[-2.5, 1.5, -1.5, 2][i % 4]}deg` }}
                className={`${tiltCard} flex h-full w-[18.5rem] flex-col sm:w-[21rem] ${p.featured ? "border-brand bg-brand text-on-brand lg:-translate-y-3" : "bg-surface"}`}
              >
                <div className="relative h-44 shrink-0 overflow-hidden">
                  <Image src={p.photo} alt="" fill sizes="336px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div aria-hidden="true" className={`absolute inset-0 ${p.featured ? "bg-[linear-gradient(180deg,transparent_40%,rgb(255_90_0/0.9)_100%)]" : "bg-[linear-gradient(180deg,transparent_40%,rgb(20_20_20/0.9)_100%)]"}`} />
                  {p.featured && <span className="absolute top-4 left-4 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-paper">Recomendado</span>}
                </div>
                <div className="flex flex-1 flex-col p-7 pt-5">
                  <p className="display text-[2rem]">{p.name}</p>
                  {p.body && <p className={`mt-2 text-sm ${muted}`}>{p.body}</p>}
                  <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
                    {price.from && <span className={`text-sm font-bold ${muted}`}>Desde</span>}
                    <span className={`display tabular-nums ${/\d/.test(price.price) ? "text-[2.5rem]" : "text-[2rem]"}`}>{price.price}</span>
                    {price.per && <span className={`text-sm font-bold ${muted}`}>{price.per}</span>}
                  </p>
                  {points.length > 0 && (
                    <ul className="mt-6 grid flex-1 content-start gap-2.5 text-[15px]">
                      {points.map((pt) => (
                        <li key={pt} className="flex items-start gap-3">
                          <Check size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${p.featured ? "" : "text-brand"}`} />
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                  <span className="mt-auto flex items-center justify-between gap-4 pt-8 font-extrabold">
                    {p.cta || "Ver más"}
                    <ArrowDot className={p.featured ? "bg-ink text-paper" : "bg-brand text-on-brand"} />
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </AnimatedContent>
    </section>
  );
}

/* ───────────────────────── Maestro destacado ───────────────────────── */

export function TeacherSpotlight({ teacher, eyebrow }: { teacher: PublicTeacher; eyebrow: string }) {
  const photo = courseImage(teacher.avatar_url);
  return (
    <div className="grid overflow-hidden rounded-[32px] bg-brand text-on-brand lg:grid-cols-[1fr_1.1fr]">
      <div className="relative min-h-[22rem] overflow-hidden bg-[#e65100] lg:min-h-[30rem]">
        {photo ? (
          <Image src={photo} alt={`Foto de ${teacher.name}`} fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
        ) : (
          <span aria-hidden="true" className="display absolute inset-0 grid place-items-center text-[clamp(7rem,18vw,12rem)] text-on-brand/90">
            {initials(teacher.name)}
          </span>
        )}
      </div>
      <div className="flex flex-col justify-between gap-10 p-8 md:p-14">
        <div>
          <Eyebrow className="text-on-brand">{eyebrow}</Eyebrow>
          <h3 className="display mt-5 flex flex-wrap items-center gap-3 text-[clamp(2.6rem,6vw,5rem)]">
            {teacher.name}
            {teacher.official_badge && <BadgeCheck size={36} className="shrink-0" aria-label={teacher.official_badge_label || "Maestro verificado"} />}
          </h3>
          <p className="mt-3 font-bold">{teacher.specialty || "Maestro de música"}</p>
          {teacher.bio && (
            <p className="mt-8 max-w-md text-lg leading-relaxed text-on-brand/85">
              <Quote size={22} aria-hidden="true" className="mb-3" />
              {teacher.bio.length > 220 ? `${teacher.bio.slice(0, 220).trimEnd()}…` : teacher.bio}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Link href={`/maestros/${teacher.slug}`} className="inline-flex h-13 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-extrabold text-paper transition-colors hover:bg-ink-soft">
            Ver su perfil <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link href="/maestros" className="text-sm font-extrabold underline underline-offset-4">
            Todos los maestros
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Programas (foto al lado) ───────────────────────── */

export function ProgramsShowcase({ content, title }: { content: HomeSections["programs"]; title: ReactNode }) {
  const items = content.items.filter((p) => p.visible && p.title.trim());
  if (!items.length) return null;
  return (
    <section className="border-t border-line py-24 md:py-32" aria-labelledby="t-programas">
      <div className="container-page">
        <Head eyebrow={content.eyebrow} title={title} body={content.body} />
        <ul className="mt-14 grid gap-14 md:gap-20">
          {items.map((p, i) => (
            <li key={`${p.title}-${i}`}>
              <AnimatedContent distance={40} duration={0.8} ease="expo.out" stagger={0.12} threshold={0.2} className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
              <div className={`relative aspect-[16/11] overflow-hidden rounded-[28px] ${i % 2 ? "md:order-2" : ""}`}>
                <Image src={p.photo} alt="" fill sizes="(min-width: 768px) 560px, 100vw" className="object-cover" />
              </div>
              <div>
                {p.kicker && <p className="text-sm font-extrabold text-brand">{p.kicker}</p>}
                <h3 className="display mt-3 text-[clamp(2rem,4.5vw,3.5rem)]">{p.title}</h3>
                {p.body && <p className="mt-4 max-w-md text-lg text-muted">{p.body}</p>}
                {p.href.trim() && (
                  <Link href={safeHref(p.href)} className="group mt-8 inline-flex items-center gap-3 font-extrabold">
                    {p.cta || "Ver más"} <ArrowDot />
                  </Link>
                )}
              </div>
              </AnimatedContent>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

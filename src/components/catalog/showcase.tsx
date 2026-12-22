import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Clock, ListMusic, Sparkles } from "lucide-react";
import { courseImage, SoonBadge } from "@/components/catalog/course-card";
import { ArrowDot, tiltCard } from "@/components/home/sections";
import { type Course, formatPrice, labelFor, modalityLine, priceLabel } from "@/lib/courses";
import type { EnabledModalities } from "@/lib/modalities";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import { type Instrument, instrumentPhoto } from "@/lib/instruments";

const L = SECTION_DEFAULTS.learn.cards;
/** Foto de apoyo según el instrumento, para cursos que aún no tienen portada. */
const BY_CATEGORY: Record<string, string> = {
  voice: L[0].photo,
  vocal_technique: L[1].photo,
  piano: L[2].photo,
  guitar: L[3].photo,
  sheet_music: L[4].photo,
  theory: L[5].photo,
};
const cover = (c: Course, i?: Instrument) => courseImage(c.image_url) ?? instrumentPhoto(i) ?? BY_CATEGORY[c.category] ?? BY_CATEGORY.voice;
const nameOf = (c: Course, i?: Instrument) => i?.name ?? labelFor.category(c.category);
const hrefOf = (c: Course) => (c.slug ? `/cursos/${c.slug}` : "/cursos");

/** Inclinación de cada tarjeta, para que la cuadrícula se vea "suelta", como en la portada. */
const TILT = [-2, 1.5, -1, 2, -1.5, 1];

function Price({ c, enabled, className = "" }: { c: Course; enabled: EnabledModalities; className?: string }) {
  const compare = Number(c.compare_at_price ?? 0);
  const p = priceLabel(c, enabled);
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 font-extrabold tabular-nums ${className}`}>
      {p.from && <span className="text-[0.6em] font-bold text-muted">Desde</span>}
      {p.text}
      {compare > p.lowest && <s className="text-[0.7em] font-normal text-muted">{formatPrice(compare, c.currency)}</s>}
    </p>
  );
}

/** El primer curso de la lista, en grande. */
export function FeaturedCourse({ course: c, instrument, enabled }: { course: Course; instrument?: Instrument; enabled: EnabledModalities }) {
  return (
    <Link href={hrefOf(c)} className="group relative grid overflow-hidden rounded-[32px] border border-line bg-surface transition-colors hover:border-line-strong md:grid-cols-[1.15fr_1fr]">
      <div className="relative aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-[28rem]">
        <Image src={cover(c, instrument)} alt="" fill priority sizes="(min-width: 768px) 620px, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
        {c.featured && (
          <span className="absolute top-5 left-5 inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1.5 text-xs font-extrabold text-on-brand">
            <Sparkles size={14} aria-hidden="true" /> Destacado
          </span>
        )}
        {!c.enrollment_open && <SoonBadge className="absolute bottom-5 left-5" />}
      </div>
      <div className="flex flex-col p-7 md:p-10">
        <p className="text-xs font-bold tracking-[0.12em] text-muted uppercase">
          {[nameOf(c, instrument), modalityLine(c, enabled), labelFor.level(c.level)].filter(Boolean).join(" · ")}
        </p>
        <h2 className="display mt-4 text-[clamp(2.25rem,5vw,4rem)] transition-colors group-hover:text-brand">{c.title}</h2>
        {c.short_description && <p className="mt-4 text-muted">{c.short_description}</p>}
        {(c.lessons_count > 0 || c.duration) && (
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            {c.lessons_count > 0 && (
              <div className="rounded-2xl border border-line p-4">
                <dt className="flex items-center gap-1.5 text-muted">
                  <ListMusic size={14} aria-hidden="true" /> Lecciones
                </dt>
                <dd className="mt-1 font-extrabold">{c.lessons_count}</dd>
              </div>
            )}
            {c.duration && (
              <div className="rounded-2xl border border-line p-4">
                <dt className="flex items-center gap-1.5 text-muted">
                  <Clock size={14} aria-hidden="true" /> Duración
                </dt>
                <dd className="mt-1 font-extrabold">{c.duration}</dd>
              </div>
            )}
          </dl>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-8">
          <Price c={c} enabled={enabled} className="text-2xl" />
          <span className="btn btn-primary">
            Ver curso <ArrowUpRight size={16} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Tarjeta inclinada de cada curso. */
export function CourseTile({ course: c, index, instrument, enabled }: { course: Course; index: number; instrument?: Instrument; enabled: EnabledModalities }) {
  return (
    <Link href={hrefOf(c)} style={{ rotate: `${TILT[index % TILT.length]}deg` }} className={`${tiltCard} flex h-full flex-col bg-surface`}>
      <div className="relative aspect-[16/11] overflow-hidden">
        <Image
          src={cover(c, instrument)}
          alt=""
          fill
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <span className="absolute top-4 left-4 rounded-full bg-ink/60 px-3 py-1 text-xs font-bold backdrop-blur-md">{nameOf(c, instrument)}</span>
        {!c.enrollment_open && <SoonBadge className="absolute bottom-4 left-4" />}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h2 className="display text-[1.75rem]">{c.title}</h2>
        <p className="mt-2 text-sm text-muted">
          {[modalityLine(c, enabled), labelFor.level(c.level)].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-auto flex items-center justify-between gap-4 pt-6">
          <Price c={c} enabled={enabled} />
          <ArrowDot />
        </div>
      </div>
    </Link>
  );
}

/** Tarjeta naranja para quien aún no sabe qué curso elegir. */
export function HelpCard({ wide }: { wide?: boolean }) {
  return (
    <Link
      href="/clases"
      style={{ rotate: wide ? "-0.6deg" : "1.5deg" }}
      className={`${tiltCard} flex h-full flex-col justify-between gap-8 border-brand bg-brand p-7 text-on-brand md:p-9 ${
        wide ? "md:flex-row md:items-end" : "min-h-[20rem]"
      }`}
    >
      <p className="display max-w-xl text-[clamp(2rem,4.5vw,2.75rem)]">¿No sabes por dónde empezar?</p>
      <div className="flex items-end justify-between gap-4 md:gap-6">
        <p className="max-w-[15rem] text-sm font-bold">Mira las clases por instrumento y encuentra la tuya.</p>
        <ArrowDot className="bg-ink text-paper" />
      </div>
    </Link>
  );
}

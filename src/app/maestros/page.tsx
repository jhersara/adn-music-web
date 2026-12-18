import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ArrowDot, Eyebrow, tiltCard } from "@/components/home/sections";
import { alternates, openGraph } from "@/lib/seo";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import { initials } from "@/lib/teachers-public";
import { getTeacherList, type TeacherListItem } from "@/lib/teacher-profile";

export const metadata: Metadata = {
  title: "Maestros",
  description: "Conoce a los maestros de ADN Music: músicos que te acompañan en canto, técnica vocal, piano, guitarra y más.",
  alternates: alternates("/maestros"),
  openGraph: openGraph({
    title: "Maestros | ADN Music",
    description: "Conoce a los maestros de ADN Music: músicos que te acompañan en canto, técnica vocal, piano, guitarra y más.",
    url: "/maestros",
  }),
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Disco de vinilo con la foto del maestro (o sus iniciales) en la etiqueta; gira al pasar el cursor. */
function Vinyl({ t }: { t: TeacherListItem }) {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-square w-40 shrink-0 rounded-full bg-ink shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] [background-image:repeating-radial-gradient(circle,rgb(255_255_255/0.07)_0_1px,transparent_1px_5px)] transition-transform duration-700 group-hover:rotate-180 motion-reduce:transition-none"
    >
      <span className="absolute inset-[28%] grid place-items-center overflow-hidden rounded-full bg-brand">
        {t.avatar ? (
          <Image src={t.avatar} alt="" fill sizes="72px" className="object-cover" />
        ) : (
          <span className="display text-2xl text-on-brand">{initials(t.teacher.name)}</span>
        )}
      </span>
      <span className="absolute inset-[48%] rounded-full bg-ink" />
    </div>
  );
}

export default async function TeachersPage() {
  const list = await getTeacherList();
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="overflow-x-clip">
        {/* Portada con foto a sangre */}
        <section className="relative isolate flex min-h-[min(40rem,calc(100dvh-5rem))] items-end overflow-hidden">
          <Image src={SECTION_DEFAULTS.learn.cards[0].photo} alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[50%_35%]" />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(7_7_7/0.4)_0%,rgb(7_7_7/0.3)_40%,rgb(7_7_7/0.97)_100%),linear-gradient(90deg,rgb(7_7_7/0.6)_0%,transparent_65%)]"
          />
          <div className="container-page grid gap-8 pt-40 pb-12 md:pb-16 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <Eyebrow>Maestros de ADN Music</Eyebrow>
              <h1 className="display mt-5 max-w-4xl text-[clamp(2.8rem,8vw,6.5rem)] leading-[0.9]">
                Maestros que escuchan <span className="text-brand">antes de enseñar.</span>
              </h1>
            </div>
            <p className="max-w-sm text-lg text-paper/85 lg:pb-3">
              Cada maestro de ADN Music te acompaña con su experiencia en el escenario, la iglesia y el aula.
            </p>
          </div>
        </section>

        {list.length ? (
          <>
            {/* Line-up: los nombres como en un cartel de festival */}
            <div className="container-page pt-16 md:pt-24">
              <section className="rounded-[32px] bg-brand p-7 pt-9 text-on-brand md:p-12" aria-labelledby="t-lineup">
                <h2 id="t-lineup" className="text-xs font-extrabold tracking-[0.16em] uppercase">
                  Line-up de maestros
                </h2>
                <ul className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-1 border-t-2 border-dashed border-on-brand/30 pt-8">
                  {list.map((t, i) => (
                    <li key={t.teacher.id} className="flex items-baseline gap-x-5">
                      <Link href={t.href} className="group inline-flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="display text-[clamp(1.9rem,5vw,3.75rem)] leading-[0.9] transition-colors group-hover:text-paper">{t.teacher.name}</span>
                        <span className="text-xs font-extrabold tracking-[0.12em] uppercase opacity-75">{t.teacher.specialty || "Maestro de música"}</span>
                      </Link>
                      {i < list.length - 1 && (
                        <span aria-hidden="true" className="text-2xl opacity-60">
                          ✦
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* Tarjetas con el disco */}
            <section className="py-24 md:py-32" aria-labelledby="t-conoce">
              <div className="container-page flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div>
                  <Eyebrow>Conócelos</Eyebrow>
                  <h2 id="t-conoce" className="display mt-4 text-[clamp(2.4rem,6.5vw,5rem)]">
                    Elige con quién aprender.
                  </h2>
                </div>
                <p className="max-w-sm text-muted md:text-right">
                  {list.length > 1 ? "Desliza para ver a todos. " : ""}Entra a su perfil para ver sus cursos y pedir clase 1 a 1.
                </p>
              </div>
              <ul className="mt-12 flex snap-x snap-mandatory scroll-px-[max(1.25rem,calc((100vw_-_1180px)/2))] gap-5 overflow-x-auto px-[max(1.25rem,calc((100vw_-_1180px)/2))] pt-6 pb-10 [scrollbar-width:none] md:px-[max(2rem,calc((100vw_-_1180px)/2))] [&::-webkit-scrollbar]:hidden">
                {list.map((t, i) => (
                  <li key={t.teacher.id} className="shrink-0 snap-start">
                    <Link
                      href={t.href}
                      style={{ rotate: `${[-2, 1.5, -1.5, 2][i % 4]}deg` }}
                      className={`${tiltCard} flex h-full w-[18.5rem] flex-col bg-surface p-7 sm:w-[20rem] ${i === 0 ? "border-brand" : ""}`}
                    >
                      <Vinyl t={t} />
                      <h3 className="display mt-8 flex items-center gap-2 text-[2rem] leading-[0.95]">
                        {t.teacher.name}
                        {t.teacher.official_badge && (
                          <BadgeCheck size={22} className="shrink-0 text-brand" aria-label={t.teacher.official_badge_label || "Maestro verificado"} />
                        )}
                      </h3>
                      <p className="mt-2 font-bold text-brand">{t.teacher.specialty || "Maestro de música"}</p>
                      {t.teacher.bio && <p className="mt-4 line-clamp-3 text-sm text-muted">{t.teacher.bio}</p>}
                      <div className="mt-auto pt-6">
                        <div className="flex items-center justify-between gap-4 border-t border-line pt-5">
                          <span className="text-sm">
                            <strong>{plural(t.courses, "curso", "cursos")}</strong>
                            {t.instruments > 0 && <span className="text-muted"> · {plural(t.instruments, "instrumento", "instrumentos")}</span>}
                          </span>
                          <ArrowDot />
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <div className="container-page py-24">
            <div className="flex flex-col items-start gap-5 rounded-3xl border border-dashed border-line-strong p-8 md:flex-row md:items-center md:justify-between md:p-10">
              <p className="max-w-xl text-lg">Muy pronto conocerás aquí a los maestros que harán parte de tu recorrido.</p>
              <Link href="/cursos" className="btn btn-ghost">
                Ver los cursos <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

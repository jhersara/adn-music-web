import type { Metadata } from "next";
import { alternates, openGraph } from "@/lib/seo";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, UserPlus } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CourseTile, FeaturedCourse, HelpCard } from "@/components/catalog/showcase";
import { CatalogFiltersBar } from "@/components/catalog/filters";
import { Eyebrow } from "@/components/home/sections";
import AnimatedContent from "@/components/react-bits/AnimatedContent";
import { type CatalogFilters, filterCourses, getActiveCourses, getEnabledModalities } from "@/lib/courses";
import { getInstruments, instrumentOf } from "@/lib/instruments";

const TITLE = "Cursos de música online: canto, piano y guitarra | ADN Music";
const DESCRIPTION =
  "Catálogo de cursos de música online en español: canto, técnica vocal, piano, guitarra, partituras y teoría. Clases en vivo, 1 a 1 o grabadas con maestros reales.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: alternates("/cursos"),
  openGraph: openGraph({ title: TITLE, description: DESCRIPTION, url: "/cursos" }),
};

const pick = (v: string | string[] | undefined) => (typeof v === "string" && v.length <= 80 ? v : undefined);

async function Catalog({ searchParams }: { searchParams: PageProps<"/cursos">["searchParams"] }) {
  const sp = await searchParams;
  const current: CatalogFilters = {
    // Enlaces guardados de cuando técnica vocal estaba aparte de canto.
    instrumento: sp.instrumento === "tecnica-vocal" ? "canto" : pick(sp.instrumento),
    modo: pick(sp.modo),
    nivel: pick(sp.nivel),
    q: pick(sp.q),
  };
  const [all, instruments, enabled] = await Promise.all([getActiveCourses(), getInstruments(), getEnabledModalities()]);
  const courses = filterCourses(all, current, instruments, enabled);
  const [first, ...rest] = courses;

  return (
    <>
      <CatalogFiltersBar current={current} instruments={instruments} enabled={enabled} />
      <p className="mt-8 text-sm text-muted" aria-live="polite">
        {courses.length === 1 ? "1 curso" : `${courses.length} cursos`}
      </p>

      {all.length === 0 ? (
        <EmptyCatalog />
      ) : !first ? (
        <div className="mt-6 rounded-3xl border border-dashed border-line-strong p-8 md:p-10">
          <p className="text-lg">No encontramos cursos con esos filtros.</p>
          <Link href="/cursos" scroll={false} className="btn btn-ghost mt-6">
            Ver todos los cursos
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <FeaturedCourse course={first} instrument={instrumentOf(first, instruments)} enabled={enabled} />
          </div>
          {rest.length === 0 ? (
            <div className="mt-12">
              <HelpCard wide />
            </div>
          ) : (
            <AnimatedContent
              as="ul"
              distance={50}
              rotate={-3}
              duration={0.8}
              ease="expo.out"
              stagger={0.1}
              threshold={0.1}
              className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3"
            >
              {rest.map((c, i) => (
                <li key={c.id}>
                  <CourseTile course={c} index={i} instrument={instrumentOf(c, instruments)} enabled={enabled} />
                </li>
              ))}
              <li>
                <HelpCard />
              </li>
            </AnimatedContent>
          )}
        </>
      )}
    </>
  );
}

function EmptyCatalog() {
  return (
    <div className="mt-6 flex flex-col items-start gap-6 rounded-3xl border border-dashed border-line-strong p-8 md:flex-row md:items-center md:justify-between md:p-10">
      <div className="max-w-xl">
        <p className="display text-[1.75rem]">Estamos preparando los primeros cursos.</p>
        <p className="mt-3 text-muted">Crea tu cuenta y te avisaremos por correo cuando abran las inscripciones.</p>
      </div>
      <Link href="/registro?next=/cursos" className="btn btn-primary">
        <UserPlus size={18} aria-hidden="true" /> Crear cuenta
      </Link>
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="flex gap-4 overflow-hidden py-2 md:gap-6">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="size-[4.5rem] shrink-0 rounded-full bg-surface md:size-20" />
        ))}
      </div>
      <div className="mt-14 h-12 max-w-[26rem] rounded-full bg-surface" />
      <div className="mt-14 h-[28rem] rounded-[32px] bg-surface" />
    </div>
  );
}

export default function CursosPage({ searchParams }: PageProps<"/cursos">) {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="container-page pt-12 pb-24 md:pt-20 md:pb-32">
        <Eyebrow>Cursos de música online</Eyebrow>
        <h1 className="display mt-4 max-w-4xl text-[clamp(2.75rem,10vw,6.5rem)]">
          Elige qué quieres <span className="text-brand">tocar</span>
        </h1>
        <p className="mt-5 max-w-md text-muted">
          Clases en vivo, 1 a 1 o grabadas, a tu ritmo y desde cualquier país. Para inscribirte necesitas una cuenta.{" "}
          <Link href="/#como-funciona" className="inline-flex items-center gap-1 font-bold text-paper hover:text-brand">
            Cómo funciona <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </p>
        <div className="mt-10">
          <Suspense fallback={<CatalogSkeleton />}>
            <Catalog searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

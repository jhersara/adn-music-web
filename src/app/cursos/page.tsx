import type { Metadata } from "next";
import { alternates, openGraph } from "@/lib/seo";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, UserPlus } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CourseCard } from "@/components/catalog/course-card";
import { CatalogFiltersBar } from "@/components/catalog/filters";
import { type CatalogFilters, filterCourses, getActiveCourses } from "@/lib/courses";

export const metadata: Metadata = {
  title: "Cursos",
  description: "Cursos de canto, técnica vocal, piano, guitarra, partituras y teoría: en vivo, 1 a 1 y grabados.",
  alternates: alternates("/cursos"),
  openGraph: openGraph({
    title: "Cursos de música online | ADN Music",
    description: "Cursos de canto, técnica vocal, piano, guitarra, partituras y teoría: en vivo, 1 a 1 y grabados.",
    url: "/cursos",
  }),
};

const pick = (v: string | string[] | undefined) => (typeof v === "string" && v.length <= 80 ? v : undefined);

async function Catalog({ searchParams }: { searchParams: PageProps<"/cursos">["searchParams"] }) {
  const sp = await searchParams;
  const current: CatalogFilters = {
    instrumento: pick(sp.instrumento),
    modo: pick(sp.modo),
    nivel: pick(sp.nivel),
    q: pick(sp.q),
  };
  const all = await getActiveCourses();
  const courses = filterCourses(all, current);

  return (
    <>
      <CatalogFiltersBar current={current} />
      <p className="mt-10 border-t border-line pt-6 text-sm text-muted" aria-live="polite">
        {courses.length === 1 ? "1 curso" : `${courses.length} cursos`}
      </p>

      {all.length === 0 ? (
        <EmptyCatalog />
      ) : courses.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-line-strong p-8 md:p-10">
          <p className="text-lg">No encontramos cursos con esos filtros.</p>
          <Link href="/cursos" scroll={false} className="btn btn-ghost mt-6">
            Ver todos los cursos
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <li key={c.id} className="flex">
              <CourseCard course={c} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function EmptyCatalog() {
  return (
    <div className="mt-8 flex flex-col items-start gap-6 rounded-3xl border border-dashed border-line-strong p-8 md:flex-row md:items-center md:justify-between md:p-10">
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
      <div className="h-12 max-w-xl rounded-full bg-surface" />
      <div className="mt-8 flex flex-wrap gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="h-10 w-24 rounded-full bg-surface" />
        ))}
      </div>
      <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="aspect-[16/10] rounded-2xl bg-surface" />
        ))}
      </div>
    </div>
  );
}

export default function CursosPage({ searchParams }: PageProps<"/cursos">) {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="container-page pt-12 pb-24 md:pt-20 md:pb-32">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h1 className="display max-w-3xl text-[clamp(2.5rem,8vw,5.5rem)]">Cursos</h1>
          <p className="max-w-md text-muted">
            Elige por instrumento, formato y nivel. Para inscribirte necesitas una cuenta.{" "}
            <Link href="/#como-funciona" className="inline-flex items-center gap-1 font-bold text-paper hover:text-brand">
              Cómo funciona <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </p>
        </div>
        <div className="mt-12">
          <Suspense fallback={<CatalogSkeleton />}>
            <Catalog searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

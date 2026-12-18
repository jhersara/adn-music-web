import type { Metadata } from "next";
import { alternates, openGraph } from "@/lib/seo";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TeacherCard } from "@/components/teachers/teacher-card";
import { getPublicTeachers } from "@/lib/teachers-public";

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

export default async function TeachersPage() {
  const teachers = await getPublicTeachers();
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="container-page pt-12 pb-24 md:pt-16 md:pb-32">
        <h1 className="display max-w-3xl text-[clamp(2.5rem,7vw,5rem)]">Maestros que escuchan antes de enseñar.</h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Cada maestro de ADN Music te acompaña con su experiencia en el escenario, la iglesia y el aula.
        </p>
        {teachers.length ? (
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teachers.map((t) => (
              <TeacherCard key={t.id} teacher={t} />
            ))}
          </div>
        ) : (
          <div className="mt-14 flex flex-col items-start gap-5 rounded-3xl border border-dashed border-line-strong p-8 md:flex-row md:items-center md:justify-between md:p-10">
            <p className="max-w-xl text-lg">Muy pronto conocerás aquí a los maestros que harán parte de tu recorrido.</p>
            <Link href="/cursos" className="btn btn-ghost">
              Ver los cursos <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

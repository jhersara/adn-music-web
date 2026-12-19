import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { OwnCourseForm } from "@/components/teacher/own-course-form";
import { requireUser } from "@/lib/panel";
import { getEnabledModalities } from "@/lib/courses";
import { courseTerms } from "@/lib/teacher-courses";

export const metadata: Metadata = { title: "Crear curso", robots: { index: false } };

async function NewCourse() {
  const { supabase, profile } = await requireUser("/docente/cursos/nuevo", "teacher");
  if (!profile.can_create_courses) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong p-6">
        <p className="font-bold">Aún no tienes permiso para crear cursos.</p>
        <p className="mt-1 text-sm text-muted">Los cursos los crea la academia. Si quieres crear y vender los tuyos, pídele el permiso a la academia.</p>
      </div>
    );
  }
  const [terms, enabled] = await Promise.all([courseTerms(supabase), getEnabledModalities()]);
  return <OwnCourseForm currency={terms.currency} commission={terms.commission} enabled={enabled} />;
}

export default function NewOwnCoursePage() {
  return (
    <div className="max-w-3xl">
      <Link href="/docente/cursos" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-paper">
        <ArrowLeft size={16} aria-hidden="true" /> Mis cursos
      </Link>
      <h1 className="mt-4 mb-3 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Crear curso</h1>
      <p className="mb-10 text-muted">Empieza con los datos básicos. Después le subes la portada y armas sus módulos y lecciones.</p>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
        <NewCourse />
      </Suspense>
    </div>
  );
}

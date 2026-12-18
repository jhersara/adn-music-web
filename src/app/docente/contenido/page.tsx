import type { Metadata } from "next";
import { Suspense } from "react";
import { Curriculum } from "@/components/admin/curriculum";
import { CoursePicker, NoCourses, pickCourse } from "@/components/teacher/course-picker";
import { teacherPortal } from "@/lib/teacher";
import { loadModules } from "@/lib/teacher-courses";

export const metadata: Metadata = { title: "Contenido de mis cursos", robots: { index: false } };

async function Content({ searchParams }: { searchParams: PageProps<"/docente/contenido">["searchParams"] }) {
  const [{ supabase, portal }, sp] = await Promise.all([teacherPortal("/docente/contenido"), searchParams]);
  const course = pickCourse(portal.courses, sp.curso);
  if (!course) return <NoCourses>Todavía no tienes cursos asignados. Cuando la academia te asigne uno, aquí podrás armar sus módulos y lecciones.</NoCourses>;

  // La base solo devuelve módulos de cursos que este maestro dicta.
  const modules = await loadModules(supabase, course.id);

  return (
    <>
      <CoursePicker courses={portal.courses} current={course.id} base="/docente/contenido" />
      <p className="mb-6 max-w-2xl text-sm text-muted">
        Organiza <strong className="text-paper">{course.title}</strong> en módulos y lecciones. Para video, audio o PDF pega el enlace
        (YouTube, Vimeo, Google Drive…). Las lecciones sin publicar quedan como borrador.
      </p>
      <Curriculum courseId={course.id} modules={modules} />
    </>
  );
}

export default function TeacherContentPage({ searchParams }: PageProps<"/docente/contenido">) {
  return (
    <>
      <h1 className="mb-8 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Contenido</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

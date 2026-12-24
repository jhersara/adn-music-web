import type { Metadata } from "next";
import { Suspense } from "react";
import { CourseAccessView } from "@/components/teacher/course-access";
import {
  CoursePicker,
  NoCourses,
  pickCourse,
} from "@/components/teacher/course-picker";
import { courseAccess, teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = {
  title: "Avance y certificados",
  robots: { index: false },
};

async function Access({ searchParams }: PageProps<"/docente/avance">) {
  const [{ supabase, portal }, sp] = await Promise.all([
    teacherPortal("/docente/avance"),
    searchParams,
  ]);
  const course = pickCourse(portal.courses, sp.curso);
  if (!course)
    return (
      <NoCourses>
        Todavía no tienes cursos asignados. Cuando la academia te asigne uno,
        aquí abrirás sus módulos y aprobarás los certificados.
      </NoCourses>
    );
  return (
    <>
      <CoursePicker
        courses={portal.courses}
        current={course.id}
        base="/docente/avance"
      />
      <CourseAccessView
        key={course.id}
        courseId={course.id}
        title={portal.courses.length > 1 ? undefined : course.title}
        access={await courseAccess(supabase, course.id)}
      />
    </>
  );
}

export default function TeacherAccessPage(props: PageProps<"/docente/avance">) {
  return (
    <>
      <h1 className="mb-8 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">
        Avance y certificados
      </h1>
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" />}
      >
        <Access {...props} />
      </Suspense>
    </>
  );
}

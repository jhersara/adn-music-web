import Link from "next/link";
import type { TeacherCourse } from "@/lib/teacher";

/** Pestañas con los cursos del maestro. Cambia ?curso= en la misma página. */
export function CoursePicker({ courses, current, base }: { courses: TeacherCourse[]; current: string; base: string }) {
  if (courses.length < 2) return null;
  return (
    <nav aria-label="Elige un curso" className="-mx-1 mb-8 flex gap-2 overflow-x-auto px-1 pb-1">
      {courses.map((c) => {
        const active = c.id === current;
        return (
          <Link
            key={c.id}
            href={`${base}?curso=${c.id}`}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              active ? "border-brand bg-brand text-on-brand" : "border-line-strong text-muted hover:text-paper"
            }`}
          >
            {c.title}
          </Link>
        );
      })}
    </nav>
  );
}

/** Curso elegido en ?curso=, si es del maestro; si no, el primero. */
export function pickCourse(courses: TeacherCourse[], wanted: string | string[] | undefined) {
  const id = typeof wanted === "string" ? wanted : undefined;
  return courses.find((c) => c.id === id) ?? courses[0] ?? null;
}

export function NoCourses({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">{children}</p>;
}

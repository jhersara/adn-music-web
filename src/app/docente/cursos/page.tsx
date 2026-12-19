import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Music2, Plus } from "lucide-react";
import { Badge } from "@/components/admin/ui";
import { money } from "@/lib/admin/shared";
import { statusOf } from "@/lib/course-status";
import { requireUser } from "@/lib/panel";
import {
  courseTerms,
  OWN_COURSE_COLUMNS,
  type OwnCourse,
} from "@/lib/teacher-courses";

export const metadata: Metadata = {
  title: "Mis cursos",
  robots: { index: false },
};

async function Courses() {
  const { supabase, userId, profile } = await requireUser(
    "/docente/cursos",
    "teacher",
  );
  const [{ data }, terms] = await Promise.all([
    supabase
      .from("courses")
      .select(OWN_COURSE_COLUMNS)
      .eq("teacher_id", userId)
      .eq("ownership", "teacher")
      .order("created_at", { ascending: false })
      .returns<OwnCourse[]>(),
    courseTerms(supabase),
  ]);
  const list = data ?? [];

  return (
    <>
      {profile.can_create_courses ? (
        <div className="mb-10 grid gap-6 rounded-3xl border border-line bg-ink-soft p-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="font-bold">Crea y vende tus propios cursos</p>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Arma el curso, súbele sus lecciones y envíalo a revisión. Cuando
              la academia lo apruebe, sale en el catálogo. De cada venta, la
              academia se queda con el{" "}
              <strong className="text-paper">{terms.commission}%</strong> y el
              resto se suma a tu saldo en «Mis pagos».
            </p>
          </div>
          <Link href="/docente/cursos/nuevo" className="btn btn-primary">
            <Plus size={18} aria-hidden="true" /> Crear curso
          </Link>
        </div>
      ) : (
        <div className="mb-10 rounded-3xl border border-line bg-ink-soft p-6">
          <p className="font-bold">Los cursos los crea la academia</p>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Los cursos que dictas los crea y te los asigna la academia; los ves
            con sus estudiantes en «Estudiantes». Si quieres crear y vender tus
            propios cursos, pídele el permiso a la academia.
          </p>
        </div>
      )}

      {list.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((c) => {
            const s = statusOf(c.status);
            return (
              <li key={c.id}>
                <Link
                  href={`/docente/cursos/${c.id}`}
                  className="group grid grid-cols-[96px_1fr] gap-4 rounded-2xl border border-line p-3 transition-colors hover:border-line-strong"
                >
                  <span className="relative aspect-square overflow-hidden rounded-xl bg-surface-2">
                    {c.image_url ? (
                      <Image
                        src={c.image_url}
                        alt=""
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="grid size-full place-items-center">
                        <Music2
                          size={22}
                          aria-hidden="true"
                          className="text-muted-2"
                        />
                      </span>
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col py-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge tone={s.tone}>{s.label}</Badge>
                    </span>
                    <span className="mt-2 truncate font-bold">{c.title}</span>
                    <span className="text-sm text-muted">
                      {Number(c.price) > 0
                        ? money(c.price, c.currency)
                        : "Gratis"}
                    </span>
                    <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-muted group-hover:text-paper">
                      Abrir <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : profile.can_create_courses ? (
        <p className="rounded-3xl border border-dashed border-line-strong p-8 text-lg">
          Todavía no has creado cursos propios.
        </p>
      ) : null}
    </>
  );
}

export default function TeacherOwnCoursesPage() {
  return (
    <>
      <h1 className="mb-8 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">
        Mis cursos
      </h1>
      <Suspense
        fallback={<div className="h-56 animate-pulse rounded-3xl bg-surface" />}
      >
        <Courses />
      </Suspense>
    </>
  );
}

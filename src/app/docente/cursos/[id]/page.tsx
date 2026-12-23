import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, MessageSquareWarning } from "lucide-react";
import { CoverUploader } from "@/components/admin/course-extras";
import { Curriculum } from "@/components/admin/curriculum";
import { Badge } from "@/components/admin/ui";
import { OwnCourseForm } from "@/components/teacher/own-course-form";
import { SubmitForReview } from "@/components/teacher/own-course-submit";
import { FlashToast } from "@/components/toast";
import { date } from "@/lib/admin/shared";
import { ALL_ENABLED, offersOf } from "@/lib/modalities";
import { statusOf } from "@/lib/course-status";
import { requireUser } from "@/lib/panel";
import { getEnabledModalities } from "@/lib/courses";
import { removeTeacherCover, uploadTeacherCover } from "@/lib/teacher-course-actions";
import { courseReviewInfo, courseTerms, loadModules, OWN_COURSE_COLUMNS, type OwnCourse } from "@/lib/teacher-courses";

export const metadata: Metadata = { title: "Mi curso", robots: { index: false } };

function Section({ n, title, children, help }: { n: number; title: string; help?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-10">
      <div className="mb-6 flex items-baseline gap-3">
        <span className="font-mono text-sm text-muted">{String(n).padStart(2, "0")}</span>
        <div>
          <h2 className="text-xl font-bold">{title}</h2>
          {help && <p className="mt-1 max-w-2xl text-sm text-muted">{help}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

async function Editor({ params, searchParams }: PageProps<"/docente/cursos/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, userId } = await requireUser(`/docente/cursos/${id}`, "teacher");
  const { data: row } = await supabase
    .from("courses")
    .select(OWN_COURSE_COLUMNS)
    .eq("id", id)
    .eq("teacher_id", userId)
    .eq("ownership", "teacher")
    .maybeSingle<OwnCourse>();
  if (!row) notFound();
  const [modules, terms, enabled, review] = await Promise.all([
    loadModules(supabase, id),
    courseTerms(supabase),
    getEnabledModalities(),
    courseReviewInfo(supabase, id),
  ]);
  const course = { ...row, ...review };

  const editable = course.status === "draft" || course.status === "changes_requested";
  const s = statusOf(course.status);
  const published = modules.reduce((n, m) => n + m.lessons.filter((l) => l.is_published).length, 0);
  const commission = course.commission_rate ?? terms.commission;

  return (
    <>
      {sp.creado === "1" && <FlashToast message="¡Curso creado! Ahora súbele una portada y arma sus lecciones." />}
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <Badge tone={s.tone}>{s.label}</Badge>
        {course.status === "active" && course.slug && (
          <Link href={`/cursos/${course.slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-semibold hover:underline">
            Ver en el catálogo <ExternalLink size={13} aria-hidden="true" />
          </Link>
        )}
      </div>
      <h1 className="mb-4 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">{course.title}</h1>
      <p className="mb-8 max-w-2xl text-muted">{s.help}</p>

      {course.status === "changes_requested" && course.review_notes && (
        <div role="note" className="mb-10 flex gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-5">
          <MessageSquareWarning size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-danger" />
          <div>
            <p className="font-bold">Lo que pide la academia{course.reviewed_at ? ` (${date(course.reviewed_at)})` : ""}</p>
            <p className="mt-1 text-sm whitespace-pre-line">{course.review_notes}</p>
          </div>
        </div>
      )}
      {course.status === "active" && course.review_notes && (
        <p className="mb-10 rounded-2xl border border-line p-5 text-sm">
          <strong>Nota de la academia:</strong> {course.review_notes}
        </p>
      )}

      <div className="grid gap-12">
        <Section n={1} title="Datos del curso" help={editable ? undefined : "No puedes cambiar los datos mientras el curso está en revisión o publicado. Si necesitas cambiarlos, escríbele a la academia."}>
          {editable ? (
            <div className="max-w-3xl">
              <OwnCourseForm course={course} currency={terms.currency} commission={commission} enabled={enabled} />
            </div>
          ) : (
            <dl className="grid max-w-3xl gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Modalidades y precios</dt>
                <dd className="font-bold">
                  {offersOf(course, ALL_ENABLED)
                    .map((o) => `${o.label}: ${o.price > 0 ? `${o.price.toLocaleString("es-CO")} ${course.currency}` : "Gratis"}`)
                    .join(" · ") || "Sin definir"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Comisión de la academia</dt>
                <dd className="font-bold">{commission}%</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted">Descripción</dt>
                <dd className="whitespace-pre-line">{course.description}</dd>
              </div>
            </dl>
          )}
        </Section>

        <Section n={2} title="Portada" help="Una imagen horizontal que represente el curso. Sale en el catálogo.">
          <div className="max-w-sm">
            {editable ? (
              <CoverUploader id={course.id} imageUrl={course.image_url} upload={uploadTeacherCover} remove={removeTeacherCover} />
            ) : course.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={course.image_url} alt="Portada del curso" className="aspect-[4/3] w-full rounded-xl object-cover" />
            ) : (
              <p className="text-sm text-muted">Sin portada.</p>
            )}
          </div>
        </Section>

        <Section n={3} title="Módulos y lecciones" help="Organiza el curso en módulos y lecciones. Para video, audio o PDF pega el enlace (YouTube, Vimeo, Google Drive…). Las lecciones sin publicar quedan como borrador.">
          <Curriculum courseId={course.id} modules={modules} />
        </Section>

        {editable && (
          <Section n={4} title="Enviar a revisión" help="La academia revisa el contenido, los módulos y los datos. Si todo está bien lo publica; si no, te devuelve notas para corregir.">
            {published === 0 && <p className="mb-4 text-sm text-danger">Para enviarlo necesitas al menos una lección publicada.</p>}
            <SubmitForReview id={course.id} disabled={published === 0} />
          </Section>
        )}
      </div>
    </>
  );
}

export default function OwnCoursePage(props: PageProps<"/docente/cursos/[id]">) {
  return (
    <>
      <Link href="/docente/cursos" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-paper">
        <ArrowLeft size={16} aria-hidden="true" /> Mis cursos
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
        <Editor {...props} />
      </Suspense>
    </>
  );
}

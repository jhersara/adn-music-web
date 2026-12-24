import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { CourseForm, type CourseFormValues } from "@/components/admin/course-form";
import { CoverUploader, DeleteCourse, PublishButton } from "@/components/admin/course-extras";
import { CommissionForm, ReviewPanel } from "@/components/admin/course-review";
import { CourseAccessView } from "@/components/teacher/course-access";
import { statusOf } from "@/lib/course-status";
import { courseAccess } from "@/lib/teacher";
import { Curriculum } from "@/components/admin/curriculum";
import { type CourseReviewInfo, courseReviewInfo, loadModules } from "@/lib/teacher-courses";
import { EnrollForm, EnrollmentStatus } from "@/components/admin/people";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, Stat, Table, Tabs } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { date, money, number } from "@/lib/admin/shared";
import { FlashToast } from "@/components/toast";
import { getEnabledModalities } from "@/lib/courses";
import { OFFER_FIELDS } from "@/lib/modalities";

export const metadata: Metadata = { title: "Editar curso" };

const TABS = ["datos", "contenido", "avance", "estudiantes"] as const;
type Tab = (typeof TABS)[number];

type CourseRow = CourseFormValues & {
  id: string;
  image_url: string | null;
  lessons_count: number;
  rating_average: number;
  rating_count: number;
  ownership: string;
  owner: { name: string | null } | null;
};

async function CourseEditor({ params, searchParams }: PageProps<"/admin/cursos/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "datos";

  const { supabase } = await requireAdmin();
  const { data: row } = await supabase
    .from("courses")
    .select(
      `id,title,slug,short_description,description,price,compare_at_price,promotion_ends_at,currency,category,level,mode,instrument,duration,teacher_id,sort_order,featured,enrollment_open,status,image_url,lessons_count,rating_average,rating_count,ownership,${OFFER_FIELDS},owner:profiles!fk_courses_teacher_id(name)`,
    )
    .eq("id", id)
    .maybeSingle<CourseRow>();
  if (!row) notFound();

  const [{ count: students }, { data: paid }, { data: settings }, review] = await Promise.all([
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("course_id", id).neq("status", "cancelled"),
    supabase.from("invoices").select("amount,currency").eq("course_id", id).eq("status", "paid"),
    supabase.from("app_settings").select("default_commission_rate").eq("key", "main").maybeSingle<{ default_commission_rate: number }>(),
    courseReviewInfo(supabase, id),
  ]);
  const course = { ...row, ...review };
  const defaultRate = Number(settings?.default_commission_rate ?? 20);
  const teacherOwned = course.ownership === "teacher";
  const s = statusOf(course.status);
  const revenue = (paid ?? []).reduce((s, r) => s + Number(r.amount), 0);

  const base = `/admin/cursos/${id}`;
  return (
    <>
      <PageHeader
        title={course.title}
        back={{ href: "/admin/cursos", label: "Cursos" }}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge tone={s.tone}>{s.label}</Badge>
            {teacherOwned && <Badge>Curso de {course.owner?.name ?? "maestro"}</Badge>}
            {course.featured && <Badge tone="brand">Destacado</Badge>}
            {course.status === "active" && course.slug && (
              <Link href={`/cursos/${course.slug}`} target="_blank" className="inline-flex items-center gap-1 font-semibold text-paper hover:underline">
                Ver en el sitio <ExternalLink size={13} aria-hidden="true" />
              </Link>
            )}
          </span>
        }
        actions={["active", "inactive"].includes(course.status) ? <PublishButton id={course.id} status={course.status} /> : undefined}
      />

      {sp.creado === "1" && <FlashToast message="Curso creado. Súbele una portada y arma su contenido; cuando esté listo, publícalo." />}

      {teacherOwned && course.status === "pending_review" && (
        <Card className="mb-8 border-brand/50">
          <CardHeader title="Este curso espera tu revisión" />
          <div className="grid gap-6 p-5 lg:grid-cols-[1fr_380px]">
            <div className="grid content-start gap-3 text-sm text-muted">
              <p>
                <strong className="text-paper">{course.owner?.name ?? "El maestro"}</strong> lo envió el {date(course.submitted_at, true)}. Revisa los datos, la
                portada y{" "}
                <Link href={`${base}?tab=contenido`} className="font-semibold text-paper underline">
                  el contenido ({course.lessons_count} lecciones)
                </Link>
                .
              </p>
              <p>
                Si lo apruebas, sale en el catálogo de inmediato. De cada venta, la academia se queda con la comisión y el resto se suma al saldo del maestro
                en «Finanzas docentes».
              </p>
              {course.review_notes && (
                <p>
                  <strong className="text-paper">Tu nota anterior:</strong> {course.review_notes}
                </p>
              )}
            </div>
            <ReviewPanel id={course.id} defaultRate={defaultRate} currentRate={course.commission_rate} />
          </div>
        </Card>
      )}
      {teacherOwned && (course.status === "draft" || course.status === "changes_requested") && (
        <p role="note" className="mb-8 rounded-xl border border-line p-4 text-sm text-muted">
          {course.status === "draft"
            ? "El maestro todavía está armando este curso. Cuando lo envíe a revisión podrás aprobarlo aquí."
            : `Le pediste cambios al maestro: «${course.review_notes ?? ""}». Cuando lo vuelva a enviar, lo verás aquí.`}
        </p>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Estudiantes" value={number(students ?? 0)} />
        <Stat label="Ingresos" value={money(revenue, course.currency)} hint={`${number(paid?.length ?? 0)} pagos`} />
        <Stat
          label="Calificación"
          value={course.rating_count > 0 ? `${Number(course.rating_average).toFixed(1)} / 5` : "—"}
          hint={`${number(course.rating_count)} reseñas`}
        />
      </div>

      <Tabs
        current={tab}
        items={[
          { key: "datos", label: "Datos del curso", href: base },
          { key: "contenido", label: `Contenido · ${course.lessons_count} lecciones`, href: `${base}?tab=contenido` },
          { key: "avance", label: "Avance y certificados", href: `${base}?tab=avance` },
          { key: "estudiantes", label: `Estudiantes · ${students ?? 0}`, href: `${base}?tab=estudiantes` },
        ]}
      />

      {tab === "datos" && <DataTab course={course} defaultRate={defaultRate} />}
      {tab === "contenido" && <ContentTab courseId={course.id} />}
      {tab === "avance" && <AccessTab courseId={course.id} />}
      {tab === "estudiantes" && <StudentsTab courseId={course.id} />}
    </>
  );
}

async function DataTab({ course, defaultRate }: { course: CourseRow & CourseReviewInfo; defaultRate: number }) {
  const { supabase } = await requireAdmin();
  const [{ data: teachers }, { data: instruments }, enabled] = await Promise.all([
    supabase.from("profiles").select("id,name").eq("role", "teacher").eq("is_active", true).order("name"),
    supabase.from("instruments").select("slug,name,category,visible").order("sort_order").order("name"),
    getEnabledModalities(),
  ]);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
      <CourseForm course={course} teachers={teachers ?? []} instruments={instruments ?? []} enabled={enabled} />
      <div className="grid gap-6 lg:sticky lg:top-8">
        <Card>
          <CardHeader title="Portada" />
          <div className="p-5">
            <CoverUploader id={course.id} imageUrl={course.image_url} />
          </div>
        </Card>
        {course.ownership === "teacher" && (
          <Card>
            <CardHeader title="Comisión de la academia" />
            <div className="p-5">
              <CommissionForm id={course.id} defaultRate={defaultRate} currentRate={course.commission_rate} />
            </div>
          </Card>
        )}
        <Card>
          <CardHeader title="Zona de riesgo" />
          <div className="grid gap-3 p-5 text-sm text-muted">
            <p>Solo se puede borrar un curso sin estudiantes ni pagos. Si ya tiene, ocúltalo del catálogo.</p>
            <DeleteCourse id={course.id} title={course.title} />
          </div>
        </Card>
      </div>
    </div>
  );
}

async function ContentTab({ courseId }: { courseId: string }) {
  const { supabase } = await requireAdmin();
  return <Curriculum courseId={courseId} modules={await loadModules(supabase, courseId)} />;
}

async function AccessTab({ courseId }: { courseId: string }) {
  const { supabase } = await requireAdmin();
  return (
    <CourseAccessView
      courseId={courseId}
      access={await courseAccess(supabase, courseId)}
      certificateBase="/admin/certificados"
    />
  );
}

async function StudentsTab({ courseId }: { courseId: string }) {
  const { supabase } = await requireAdmin();
  const { data } = await supabase
    .from("enrollments")
    .select("id,status,progress_percent,enrolled_at,last_activity_at,profiles!fk_enrollments_student_id(name)")
    .eq("course_id", courseId)
    .order("enrolled_at", { ascending: false })
    .limit(500);
  const rows = (data ?? []) as unknown as {
    id: string;
    status: string;
    progress_percent: number;
    enrolled_at: string;
    last_activity_at: string | null;
    profiles: { name: string } | null;
  }[];

  return (
    <div className="grid gap-6">
      <EnrollForm courseId={courseId} />
      {rows.length === 0 ? (
        <EmptyState title="Nadie se ha inscrito todavía.">
          Cuando alguien pague o lo inscribas a mano, aparecerá aquí con su progreso.
        </EmptyState>
      ) : (
        <Table
          label="Estudiantes del curso"
          head={
            <>
              <th scope="col">Estudiante</th>
              <th scope="col">Inscrito</th>
              <th scope="col">Última actividad</th>
              <th scope="col" className="text-right">Progreso</th>
              <th scope="col">Estado</th>
            </>
          }
        >
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-semibold">{r.profiles?.name ?? "Estudiante"}</td>
              <td className="text-muted">{date(r.enrolled_at)}</td>
              <td className="text-muted">{date(r.last_activity_at)}</td>
              <td className="text-right tabular-nums">{r.progress_percent}%</td>
              <td>
                <EnrollmentStatus id={r.id} status={r.status} label={`Estado de ${r.profiles?.name ?? "la inscripción"}`} />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

export default function EditCoursePage(props: PageProps<"/admin/cursos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CourseEditor {...props} />
    </Suspense>
  );
}

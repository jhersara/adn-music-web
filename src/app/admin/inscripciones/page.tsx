import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EnrollForm, EnrollmentStatus } from "@/components/admin/people";
import { EmptyState, PageHeader, Skeleton, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { ENROLLMENT_STATUS, date } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Inscripciones" };

type Row = {
  id: string;
  status: string;
  progress_percent: number;
  enrolled_at: string;
  profiles: { name: string } | null;
  courses: { id: string; title: string } | null;
};

async function Enrollments({ searchParams }: { searchParams: PageProps<"/admin/inscripciones">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const estado = typeof sp.estado === "string" && ENROLLMENT_STATUS.some((s) => s.value === sp.estado) ? sp.estado : "";
  const curso = typeof sp.curso === "string" && /^[0-9a-f-]{36}$/i.test(sp.curso) ? sp.curso : "";

  let query = supabase
    .from("enrollments")
    .select("id,status,progress_percent,enrolled_at,profiles!fk_enrollments_student_id(name),courses(id,title)")
    .order("enrolled_at", { ascending: false })
    .limit(300);
  if (estado) query = query.eq("status", estado);
  if (curso) query = query.eq("course_id", curso);

  const [{ data, error }, { data: courses }] = await Promise.all([
    query.returns<Row[]>(),
    supabase.from("courses").select("id,title").order("title"),
  ]);

  return (
    <div className="grid gap-6">
      <EnrollForm courses={courses ?? []} />

      <form className="flex flex-wrap items-end gap-3" aria-label="Filtrar inscripciones">
        <div className="grid gap-1.5">
          <label htmlFor="f-curso" className="text-xs font-semibold text-muted">Curso</label>
          <select id="f-curso" name="curso" defaultValue={curso} className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm">
            <option value="">Todos los cursos</option>
            {(courses ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="f-estado" className="text-xs font-semibold text-muted">Estado</label>
          <select id="f-estado" name="estado" defaultValue={estado} className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm">
            <option value="">Todos</option>
            {ENROLLMENT_STATUS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-ghost btn-sm">Filtrar</button>
        {(estado || curso) && (
          <Link href="/admin/inscripciones" className="text-sm font-semibold text-muted hover:text-paper">Quitar filtros</Link>
        )}
      </form>

      {error ? (
        <p role="alert" className="text-sm text-danger">No se pudieron cargar las inscripciones.</p>
      ) : !data?.length ? (
        <EmptyState title={estado || curso ? "No hay inscripciones con esos filtros." : "Aún no hay inscripciones."}>
          Las inscripciones llegan cuando alguien paga un curso, se inscribe a uno gratuito o lo inscribes a mano desde aquí.
        </EmptyState>
      ) : (
        <Table
          label="Inscripciones"
          head={
            <>
              <th scope="col">Estudiante</th>
              <th scope="col">Curso</th>
              <th scope="col">Fecha</th>
              <th scope="col" className="text-right">Progreso</th>
              <th scope="col">Estado</th>
            </>
          }
        >
          {data.map((r) => (
            <tr key={r.id}>
              <td className="font-semibold">{r.profiles?.name ?? "—"}</td>
              <td>
                {r.courses ? (
                  <Link href={`/admin/cursos/${r.courses.id}?tab=estudiantes`} className="hover:underline">{r.courses.title}</Link>
                ) : "—"}
              </td>
              <td className="text-muted">{date(r.enrolled_at)}</td>
              <td className="text-right tabular-nums">{r.progress_percent}%</td>
              <td><EnrollmentStatus id={r.id} status={r.status} label={`Estado de ${r.profiles?.name ?? "la inscripción"}`} /></td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

export default function EnrollmentsPage(props: PageProps<"/admin/inscripciones">) {
  return (
    <>
      <PageHeader title="Inscripciones" description="Quién está en cada curso. Puedes inscribir a alguien a mano (becas o pagos por fuera) o cambiar el estado." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Enrollments searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

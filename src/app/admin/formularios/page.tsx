import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { Badge, EmptyState, PageHeader, PageSkeleton, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { date, number } from "@/lib/admin/shared";
import { FlashToast } from "@/components/toast";

export const metadata: Metadata = { title: "Formularios" };

type FormRow = {
  id: string;
  title: string;
  status: string;
  updated_at: string;
  allow_multiple_responses: boolean;
  questions: unknown[];
  course: { title: string } | null;
  response_count: number;
};

async function Forms({ searchParams }: { searchParams: PageProps<"/admin/formularios">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const { data, error } = await supabase.rpc("get_manager_forms");
  const rows = (data ?? []) as FormRow[];

  return (
    <>
      {sp.borrado && <FlashToast message="Formulario borrado." />}
      {error && <p role="alert" className="mb-5 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm">No se pudieron cargar los formularios.</p>}
      {rows.length ? (
        <Table label="Formularios" head={<><th>Formulario</th><th>Para</th><th>Preguntas</th><th>Respuestas</th><th>Estado</th><th>Actualizado</th></>}>
          {rows.map((f) => (
            <tr key={f.id}>
              <td>
                <Link href={`/admin/formularios/${f.id}`} className="font-semibold hover:text-brand">{f.title}</Link>
              </td>
              <td className="text-muted">{f.course?.title ?? "Todos los estudiantes"}</td>
              <td className="tabular-nums">{f.questions?.length ?? 0}</td>
              <td>
                <Link href={`/admin/formularios/${f.id}?tab=respuestas`} className="font-semibold tabular-nums hover:text-brand">{number(f.response_count)}</Link>
              </td>
              <td>{f.status === "published" ? <Badge tone="success">Publicado</Badge> : <Badge>Borrador</Badge>}</td>
              <td className="text-muted">{date(f.updated_at)}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState
          title="Todavía no hay formularios"
          action={
            <Link href="/admin/formularios/nuevo" className="btn btn-sm btn-primary">
              <Plus size={16} aria-hidden="true" /> Crear formulario
            </Link>
          }
        >
          Crea encuestas, evaluaciones de inicio o solicitudes para tus estudiantes. Puedes dirigirlos a todos o solo a los inscritos en un curso.
        </EmptyState>
      )}
    </>
  );
}

export default function FormsPage({ searchParams }: PageProps<"/admin/formularios">) {
  return (
    <>
      <PageHeader
        title="Formularios"
        description="Encuestas y formularios para los estudiantes, con sus respuestas."
        actions={
          <Link href="/admin/formularios/nuevo" className="btn btn-sm btn-primary">
            <Plus size={16} aria-hidden="true" /> Nuevo formulario
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Forms searchParams={searchParams} />
      </Suspense>
    </>
  );
}

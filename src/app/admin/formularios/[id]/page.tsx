import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { FormBuilder, type BuilderForm } from "@/components/admin/form-builder";
import { RowAction } from "@/components/admin/row-action";
import { EmptyState, PageHeader, PageSkeleton, Table, Tabs } from "@/components/admin/ui";
import { deleteForm, setFormStatus } from "@/lib/admin/form-actions";
import { answerText, loadResponses } from "@/lib/admin/form-responses";
import { requireAdmin } from "@/lib/admin/guard";
import { date } from "@/lib/admin/shared";
import { FlashToast } from "@/components/toast";

export const metadata: Metadata = { title: "Formulario" };

type Q = { id: string; type: string; label: string; required: boolean; options: string[]; image_url: string | null };

async function FormDetail({ params, searchParams }: PageProps<"/admin/formularios/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = sp.tab === "respuestas" ? "respuestas" : "editar";
  const { supabase } = await requireAdmin();

  const [{ data: form }, { data: courses }] = await Promise.all([
    supabase.from("forms").select("id,title,description,status,course_id,allow_multiple_responses,updated_at").eq("id", id).maybeSingle(),
    supabase.from("courses").select("id,title").order("title"),
  ]);
  if (!form) notFound();
  const { questions, responses } = await loadResponses(supabase, id);

  const header = (
    <PageHeader
      title={form.title}
      back={{ href: "/admin/formularios", label: "Formularios" }}
      actions={
        <div className="flex flex-wrap items-center gap-4">
          <RowAction action={setFormStatus} fields={{ id, status: form.status === "published" ? "draft" : "published" }} tone={form.status === "published" ? "neutral" : "brand"}>
            {form.status === "published" ? "Ocultar" : "Publicar"}
          </RowAction>
          {responses.length === 0 && (
            <RowAction action={deleteForm} fields={{ id }} confirm="¿Borrar este formulario? No se puede deshacer." tone="danger">
              Borrar
            </RowAction>
          )}
        </div>
      }
    />
  );

  return (
    <>
      {header}
      {sp.creado && <FlashToast message="Formulario creado." />}
      <Tabs
        current={tab}
        items={[
          { key: "editar", label: "Preguntas", href: `/admin/formularios/${id}` },
          { key: "respuestas", label: `Respuestas (${responses.length})`, href: `/admin/formularios/${id}?tab=respuestas` },
        ]}
      />
      {tab === "editar" ? (
        <FormBuilder
          key={form.updated_at}
          courses={courses ?? []}
          responses={responses.length}
          initial={{
            id,
            title: form.title,
            description: form.description ?? "",
            status: form.status as BuilderForm["status"],
            course_id: form.course_id ?? "",
            allow_multiple: form.allow_multiple_responses,
            questions: await supabase
              .from("form_questions")
              .select("id,type,label,required,options,image_url")
              .eq("form_id", id)
              .order("sort_order")
              .then(({ data }) =>
                ((data ?? []) as Q[]).map((q) => ({
                  key: q.id,
                  id: q.id,
                  type: q.type,
                  label: q.label,
                  required: q.required,
                  options: Array.isArray(q.options) ? q.options : [],
                  imageUrl: q.image_url ?? undefined,
                })),
              ),
          }}
        />
      ) : responses.length ? (
        <>
          <div className="mb-4 flex justify-end">
            <a href={`/admin/formularios/${id}/csv`} className="btn btn-sm btn-ghost">
              <Download size={16} aria-hidden="true" /> Descargar CSV
            </a>
          </div>
          <Table label="Respuestas" head={<><th>Persona</th><th>Fecha</th>{questions.map((q) => <th key={q.id} className="min-w-48">{q.label}</th>)}</>}>
            {responses.map((r) => (
              <tr key={r.id}>
                <td className="font-semibold whitespace-nowrap">{r.name}</td>
                <td className="whitespace-nowrap text-muted">{date(r.submitted_at, true)}</td>
                {questions.map((q) => (
                  <td key={q.id} className="max-w-80 align-top">
                    <span className="line-clamp-4">{answerText(r.answers[q.id]) || <span className="text-muted-2">—</span>}</span>
                  </td>
                ))}
              </tr>
            ))}
          </Table>
        </>
      ) : (
        <EmptyState title="Sin respuestas todavía">
          {form.status === "published" ? "Cuando los estudiantes respondan, aparecerán aquí." : "Publica el formulario para que los estudiantes puedan responderlo."}
        </EmptyState>
      )}
    </>
  );
}

export default function FormPage(props: PageProps<"/admin/formularios/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FormDetail {...props} />
    </Suspense>
  );
}

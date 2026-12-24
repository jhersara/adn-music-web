import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { RowAction } from "@/components/admin/row-action";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, Stat, Table } from "@/components/admin/ui";
import { issueCertificate, reissueCertificate, revokeCertificate } from "@/lib/admin/academy-actions";
import { requireAdmin } from "@/lib/admin/guard";
import { date, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Certificados" };

type Cert = {
  id: string;
  certificate_number: string;
  status: string;
  issued_at: string;
  revoked_reason: string | null;
  student: { name: string } | null;
  course: { title: string } | null;
};
type ToApprove = { enrollment_id: string; student: string; course: string; course_id: string; teacher: string | null; ready_at: string | null };
type Pending = { id: string; completed_at: string | null; student: { name: string } | null; course: { title: string } | null; certificates: { id: string }[] };

async function Certificates({ searchParams }: { searchParams: PageProps<"/admin/certificados">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";

  const [certs, completed, waiting] = await Promise.all([
    supabase
      .from("certificates")
      .select("id,certificate_number,status,issued_at,revoked_reason,student:profiles!fk_certificates_student_id(name),course:courses!fk_certificates_course_id(title)")
      .order("issued_at", { ascending: false })
      .limit(500)
      .returns<Cert[]>(),
    supabase
      .from("enrollments")
      .select("id,completed_at,student:profiles!fk_enrollments_student_id(name),course:courses(title),certificates(id)")
      .eq("status", "completed")
      .gte("progress_percent", 100)
      .order("completed_at", { ascending: false })
      .limit(500)
      .returns<Pending[]>(),
    supabase.rpc("get_pending_certificates"),
  ]);
  const all = certs.data ?? [];
  const needle = q.toLowerCase();
  const rows = q
    ? all.filter((c) => [c.certificate_number, c.student?.name, c.course?.title].some((v) => v?.toLowerCase().includes(needle)))
    : all;
  const toApprove = (waiting.data ?? []) as ToApprove[];
  const pending = (completed.data ?? []).filter((e) => !e.certificates?.length);

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Por aprobar" value={number(toApprove.length)} hint="Terminaron y esperan revisión" />
        <Stat label="Emitidos" value={number(all.filter((c) => c.status === "issued").length)} />
        <Stat label="Revocados" value={number(all.filter((c) => c.status === "revoked").length)} />
        <Stat label="Por emitir" value={number(pending.length)} hint="Cursos terminados sin certificado" />
      </div>

      {toApprove.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Esperan la aprobación del maestro" />
          <div className="p-4">
            <Table label="Por aprobar" head={<><th>Estudiante</th><th>Curso</th><th>Maestro</th><th>Terminó</th><th><span className="sr-only">Acción</span></th></>}>
              {toApprove.map((e) => (
                <tr key={e.enrollment_id}>
                  <td className="font-semibold">{e.student}</td>
                  <td>{e.course}</td>
                  <td className="text-muted">{e.teacher ?? "Sin maestro"}</td>
                  <td className="text-muted">{date(e.ready_at)}</td>
                  <td>
                    <Link href={`/admin/cursos/${e.course_id}?tab=avance#e-${e.enrollment_id}`} className="text-sm font-semibold text-brand hover:text-brand-hover">
                      Revisar y aprobar
                    </Link>
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        </Card>
      )}

      {pending.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Cursos terminados sin certificado" />
          <div className="p-4">
            <Table label="Por emitir" head={<><th>Estudiante</th><th>Curso</th><th>Terminó</th><th><span className="sr-only">Acción</span></th></>}>
              {pending.map((e) => (
                <tr key={e.id}>
                  <td className="font-semibold">{e.student?.name ?? "Estudiante"}</td>
                  <td>{e.course?.title ?? "Curso"}</td>
                  <td className="text-muted">{date(e.completed_at)}</td>
                  <td>
                    <RowAction action={issueCertificate} fields={{ enrollment_id: e.id }} tone="brand">Emitir certificado</RowAction>
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        </Card>
      )}

      <form className="mb-5 flex max-w-md gap-2" role="search">
        <label htmlFor="q" className="sr-only">Buscar certificado</label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Número, estudiante o curso"
          className="h-10 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm placeholder:text-muted-2 focus:border-paper focus:outline-none"
        />
        <button className="btn btn-sm btn-ghost">Buscar</button>
      </form>

      {rows.length ? (
        <Table label="Certificados" head={<><th>Número</th><th>Estudiante</th><th>Curso</th><th>Emitido</th><th>Estado</th><th>Acciones</th></>}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="font-mono text-xs">{c.certificate_number}</td>
              <td className="font-semibold">{c.student?.name ?? "Estudiante"}</td>
              <td>{c.course?.title ?? "Curso"}</td>
              <td className="text-muted">{date(c.issued_at)}</td>
              <td>
                {c.status === "issued" ? <Badge tone="success">Vigente</Badge> : <Badge tone="danger">Revocado</Badge>}
                {c.revoked_reason && <p className="mt-1 text-xs text-muted">{c.revoked_reason}</p>}
              </td>
              <td>
                <div className="flex flex-wrap gap-4">
                  <Link href={`/admin/certificados/${c.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-paper">
                    <FileText size={14} aria-hidden="true" /> Ver
                  </Link>
                  {c.status === "issued" ? (
                    <RowAction action={revokeCertificate} fields={{ id: c.id }} ask={{ name: "reason", question: "Motivo de la revocación (opcional):" }} tone="danger">
                      Revocar
                    </RowAction>
                  ) : (
                    <RowAction action={reissueCertificate} fields={{ id: c.id }} tone="brand">Emitir de nuevo</RowAction>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState title={q ? "Sin resultados" : "Todavía no hay certificados"}>
          Cuando un estudiante completa un curso, su maestro (o tú) revisa el trabajo y aprueba el certificado.
        </EmptyState>
      )}
    </>
  );
}

export default function CertificatesPage({ searchParams }: PageProps<"/admin/certificados">) {
  return (
    <>
      <PageHeader title="Certificados" description="Emite, revisa y revoca los certificados de los cursos terminados." />
      <Suspense fallback={<PageSkeleton />}>
        <Certificates searchParams={searchParams} />
      </Suspense>
    </>
  );
}

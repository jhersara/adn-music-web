import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { Badge, EmptyState, PageHeader, PageSkeleton, Stat, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { ATTENDANCE, attendanceFilters } from "@/lib/admin/attendance";
import { date, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Asistencia" };

type Row = {
  id: string;
  date: string;
  sessionTitle: string;
  courseTitle: string;
  teacherName: string;
  studentName: string;
  studentEmail: string;
  status: string;
  totalMinutes: number;
};

async function Attendance({ searchParams }: { searchParams: PageProps<"/admin/asistencia">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const f = await attendanceFilters(searchParams);
  const [{ data, error }, { data: courses }] = await Promise.all([
    supabase.rpc("get_admin_attendance_history", { p_filters: f }),
    supabase.from("courses").select("id,title").order("title"),
  ]);
  const result = (data ?? { rows: [], totals: { records: 0, present: 0, late: 0, minutes: 0 } }) as {
    rows: Row[];
    totals: { records: number; present: number; late: number; minutes: number };
  };
  const t = result.totals;
  const qs = new URLSearchParams(Object.entries({ desde: f.from, hasta: f.to, estado: f.status, curso: f.courseId, q: f.search }).filter(([, v]) => v)).toString();
  const input = "h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm focus:border-paper focus:outline-none";

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Registros" value={number(t.records)} />
        <Stat label="Asistencia" value={t.records ? `${Math.round(((t.present + t.late) / t.records) * 100)}%` : "—"} hint="Presentes o con retraso" />
        <Stat label="Llegaron tarde" value={number(t.late)} />
        <Stat label="Horas en clase" value={number(Math.round(Number(t.minutes) / 60))} hint={`${number(Math.round(Number(t.minutes)))} minutos`} />
      </div>

      <form className="mb-5 grid gap-3 rounded-2xl border border-line bg-ink-soft p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.4fr_auto] lg:items-end" role="search">
        <label className="grid gap-1 text-xs font-semibold text-muted">
          Desde
          <input type="date" name="desde" defaultValue={f.from} className={input} />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-muted">
          Hasta
          <input type="date" name="hasta" defaultValue={f.to} className={input} />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-muted">
          Estado
          <select name="estado" defaultValue={f.status} className={input}>
            <option value="">Todos</option>
            {Object.entries(ATTENDANCE).map(([k, [l]]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-muted">
          Curso
          <select name="curso" defaultValue={f.courseId} className={input}>
            <option value="">Todos</option>
            {(courses ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-muted">
          Buscar
          <input name="q" defaultValue={f.search} placeholder="Estudiante, correo o clase" className={input} />
        </label>
        <div className="flex gap-2">
          <button className="btn btn-sm btn-primary">Filtrar</button>
          {qs && <Link href="/admin/asistencia" className="btn btn-sm btn-ghost">Limpiar</Link>}
        </div>
      </form>

      {error && <p role="alert" className="mb-5 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm">{error.message}</p>}

      {result.rows.length ? (
        <>
          <div className="mb-3 flex justify-end">
            <a href={`/admin/asistencia/csv${qs ? `?${qs}` : ""}`} className="btn btn-sm btn-ghost">
              <Download size={16} aria-hidden="true" /> Descargar CSV
            </a>
          </div>
          <Table label="Historial de asistencia" head={<><th>Fecha</th><th>Clase</th><th>Maestro</th><th>Estudiante</th><th>Estado</th><th>Minutos</th></>}>
            {result.rows.slice(0, 500).map((r) => {
              const [label, tone] = ATTENDANCE[r.status] ?? [r.status, "neutral" as const];
              return (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-muted">{date(r.date, true)}</td>
                  <td>
                    <p className="font-semibold">{r.sessionTitle}</p>
                    <p className="text-xs text-muted">{r.courseTitle}</p>
                  </td>
                  <td>{r.teacherName}</td>
                  <td>
                    <p>{r.studentName}</p>
                    <p className="text-xs text-muted">{r.studentEmail}</p>
                  </td>
                  <td><Badge tone={tone}>{label}</Badge></td>
                  <td className="tabular-nums">{Math.round(Number(r.totalMinutes))}</td>
                </tr>
              );
            })}
          </Table>
          {result.rows.length > 500 && <p className="mt-3 text-xs text-muted">Se muestran 500 de {number(result.rows.length)} registros. Descarga el CSV para verlos todos.</p>}
        </>
      ) : (
        <EmptyState title="Sin registros de asistencia">
          {qs ? "Nada coincide con los filtros." : "La asistencia se registra cuando los estudiantes entran a las clases en vivo o cuando el maestro la marca."}
        </EmptyState>
      )}
    </>
  );
}

export default function AttendancePage({ searchParams }: PageProps<"/admin/asistencia">) {
  return (
    <>
      <PageHeader title="Asistencia" description="Historial de asistencia a las clases en vivo, con filtros y descarga." />
      <Suspense fallback={<PageSkeleton />}>
        <Attendance searchParams={searchParams} />
      </Suspense>
    </>
  );
}

import { joinHref } from "@/lib/classroom-link";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AttendanceForm, type RosterRow } from "@/components/teacher/attendance-form";
import { SessionForm, SessionStatusButtons } from "@/components/teacher/forms";
import { dateTime } from "@/lib/panel";
import { activeStudents, bogotaLocal, teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = { title: "Asistencia", robots: { index: false } };

type SessionRow = {
  id: string;
  course_id: string | null;
  student_id: string | null;
  teacher_id: string | null;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  meeting_url: string | null;
  location: string | null;
};

const STATUS: Record<string, string> = { scheduled: "Programada", completed: "Dada", cancelled: "Cancelada" };
const nowMs = () => Date.now();

type Data = {
  session: { id: string; title: string; starts_at: string; meeting_url: string | null; course: { title: string } | null };
  roster: { student: { id: string; name: string }; attendance: { status: RosterRow["status"]; notes: string | null } | null }[];
};

async function Attendance({ params }: { params: PageProps<"/docente/clases/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, userId, portal } = await teacherPortal(`/docente/clases/${id}`);
  const [{ data, error }, { data: row }] = await Promise.all([
    supabase.rpc("get_session_attendance", { p_session_id: id }),
    supabase
      .from("class_sessions")
      .select("id,course_id,student_id,teacher_id,title,description,starts_at,ends_at,status,meeting_url,location")
      .eq("id", id)
      .maybeSingle<SessionRow>(),
  ]);
  if (error || !data || !row) notFound();
  const mine = row.teacher_id === userId;
  const started = new Date(row.starts_at).getTime() <= nowMs();
  const scheduled = row.status === "scheduled";
  const { session, roster } = data as Data;
  const rows: RosterRow[] = roster.map((r) => ({ id: r.student.id, name: r.student.name, status: r.attendance?.status ?? null, notes: r.attendance?.notes ?? null }));

  return (
    <div className="max-w-2xl">
      <Link href="/docente/calendario" className="text-sm font-bold text-muted hover:text-paper">← Calendario</Link>
      <h1 className="mt-6 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">{session.title}</h1>
      <p className="mt-2 text-muted first-letter:uppercase">
        {dateTime(session.starts_at)}
        {session.course ? ` · ${session.course.title}` : ""} · <span className="font-bold text-paper">{STATUS[row.status] ?? row.status}</span>
      </p>
      {scheduled && (
        <a
          href={joinHref(row.id, row.meeting_url)}
          {...(row.meeting_url ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="btn btn-primary btn-sm mt-4"
        >
          {row.meeting_url ? "Abrir videollamada" : "Entrar al aula"}
        </a>
      )}
      {mine && scheduled && (
        <div className="mt-6">
          <SessionStatusButtons id={row.id} canComplete={started} canCancel={!started} />
          {started && <p className="mt-2 text-sm text-muted">Cuando termines, márcala como dada y toma la asistencia para poder reportar la evidencia.</p>}
        </div>
      )}
      <h2 className="mt-12 text-xs font-bold tracking-[0.12em] text-muted uppercase">Asistencia</h2>
      <div className="mt-4">
        {rows.length ? (
          <AttendanceForm sessionId={session.id} roster={rows} />
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">Esta clase todavía no tiene estudiantes.</p>
        )}
      </div>
      {mine && scheduled && row.course_id && (
        <details className="mt-12 rounded-2xl border border-line bg-ink-soft p-5">
          <summary className="cursor-pointer font-bold">Editar clase</summary>
          <div className="mt-4">
            <SessionForm
              courses={portal.courses}
              students={activeStudents(portal)}
              session={{
                id: row.id,
                course_id: row.course_id,
                student_id: row.student_id,
                title: row.title,
                description: row.description,
                starts_local: bogotaLocal(row.starts_at),
                duration: Math.round((new Date(row.ends_at).getTime() - new Date(row.starts_at).getTime()) / 60000),
                meeting_url: row.meeting_url,
                location: row.location,
              }}
            />
          </div>
        </details>
      )}
    </div>
  );
}

export default function AttendancePage({ params }: PageProps<"/docente/clases/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 max-w-2xl animate-pulse rounded-3xl bg-surface" />}>
      <Attendance params={params} />
    </Suspense>
  );
}

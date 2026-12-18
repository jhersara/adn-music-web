import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClassLogForm } from "@/components/teacher/class-log-form";
import { dateTime, shortDate } from "@/lib/panel";
import { teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = { title: "Mis clases", robots: { index: false } };

type Session = { id: string; title: string; starts_at: string; status: string; course: { title: string } | null; student: { name: string } | null };
type Eligible = { id: string; title: string; ends_at: string; course: { title: string } | null };
type Log = { id: string; class_date: string; status: string; rejection_reason: string | null; session: { title: string } | null; course: { title: string } | null };

const SESSION: Record<string, string> = { scheduled: "Programada", live: "En curso", completed: "Dada", cancelled: "Cancelada" };
const LOG: Record<string, [string, string]> = {
  pending: ["En revisión", "text-brand"],
  approved: ["Aprobada", "text-success"],
  rejected: ["Rechazada", "text-danger"],
  paid: ["Pagada", "text-success"],
};
const nowMs = () => Date.now();

async function Classes() {
  const { supabase, userId } = await teacherPortal("/docente/clases");
  const since = new Date(nowMs() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: sessions }, { data: finance }] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id,title,starts_at,status,course:courses!fk_class_sessions_course_id(title),student:profiles!fk_class_sessions_student_id(name)")
      .gte("starts_at", since)
      .order("starts_at", { ascending: false })
      .limit(60)
      .returns<Session[]>(),
    supabase.rpc("get_teacher_finance"),
  ]);
  const eligible = ((finance?.eligible_sessions ?? []) as Eligible[]).slice(0, 20);
  const logs = ((finance?.class_logs ?? []) as Log[]).slice(0, 20);

  return (
    <div className="grid gap-14 lg:grid-cols-[1.4fr_1fr]">
      <section aria-labelledby="t-lista">
        <h2 id="t-lista" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Clases de los últimos 30 días y próximas</h2>
        {sessions?.length ? (
          <ul className="mt-4 grid gap-2">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/docente/clases/${s.id}`} className="flex items-center justify-between gap-4 rounded-2xl border border-line p-4 transition-colors hover:border-line-strong">
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{s.title}</span>
                    <span className="block text-sm text-muted first-letter:uppercase">
                      {dateTime(s.starts_at)} · {s.course?.title ?? s.student?.name ?? "Clase"}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-bold text-muted">{SESSION[s.status] ?? s.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">No hay clases en este periodo. Prográmalas en la pestaña Calendario.</p>
        )}
      </section>

      <div className="grid content-start gap-14">
        <section aria-labelledby="t-reportar">
          <h2 id="t-reportar" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Clases por reportar</h2>
          <p className="mt-2 text-sm text-muted">Sube una evidencia de cada clase dada (foto, grabación o documento). La academia la revisa y la suma a tu pago.</p>
          {eligible.length ? (
            <ul className="mt-4 grid gap-4">
              {eligible.map((s) => (
                <li key={s.id} className="rounded-2xl border border-line bg-ink-soft p-4">
                  <p className="font-bold">{s.title}</p>
                  <p className="mb-3 text-sm text-muted">{shortDate(s.ends_at)}{s.course ? ` · ${s.course.title}` : ""}</p>
                  <ClassLogForm sessionId={s.id} userId={userId} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">No tienes clases pendientes por reportar. Aparecen aquí cuando una clase queda marcada como dada y tiene asistencia.</p>
          )}
        </section>

        {logs.length > 0 && (
          <section aria-labelledby="t-enviadas">
            <h2 id="t-enviadas" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Evidencias enviadas</h2>
            <ul className="mt-4 grid gap-2 text-sm">
              {logs.map((l) => {
                const [label, tone] = LOG[l.status] ?? [l.status, "text-muted"];
                return (
                  <li key={l.id} className="rounded-xl border border-line p-3">
                    <div className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">{l.session?.title ?? l.course?.title ?? "Clase"} · {shortDate(l.class_date)}</span>
                      <span className={`shrink-0 font-bold ${tone}`}>{label}</span>
                    </div>
                    {l.status === "rejected" && l.rejection_reason && <p className="mt-1 text-muted">Motivo: {l.rejection_reason}</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

export default function TeacherClassesPage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mis clases</h1>
      <Suspense fallback={<div className="h-60 animate-pulse rounded-3xl bg-surface" />}>
        <Classes />
      </Suspense>
    </>
  );
}

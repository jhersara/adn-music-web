import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, CalendarClock, Users, Video } from "lucide-react";
import { dateTime } from "@/lib/panel";
import { profileMissing, teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = { title: "Panel del maestro", robots: { index: false } };

type Session = { id: string; title: string; starts_at: string; meeting_url: string | null; status: string; course: { title: string } | null; student: { name: string } | null };

const nowMs = () => Date.now();

async function Overview() {
  const { supabase, profile, portal } = await teacherPortal("/docente");
  const now = nowMs();
  const { data: sessions } = await supabase
    .from("class_sessions")
    .select("id,title,starts_at,meeting_url,status,course:courses!fk_class_sessions_course_id(title),student:profiles!fk_class_sessions_student_id(name)")
    .gte("starts_at", new Date(now - 60 * 60 * 1000).toISOString())
    .neq("status", "cancelled")
    .order("starts_at")
    .limit(6)
    .returns<Session[]>();
  const missing = profileMissing(profile);
  const active = (courseId: string) => portal.enrollments.filter((e) => e.courseId === courseId && e.status === "active").length;
  const firstName = profile.name?.split(" ")[0] ?? "";

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Hola{firstName ? `, ${firstName}` : ""}.</h1>
      {missing.length > 0 && (
        <Link href="/docente/perfil" className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-brand/40 bg-brand-soft p-4 text-sm">
          <span>Completa tu perfil ({missing.join(", ")}) para poder enviar evidencias de clase y recibir pagos.</span>
          <ArrowUpRight size={18} aria-hidden="true" className="shrink-0 text-brand" />
        </Link>
      )}

      <div className="mt-14 grid gap-14 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="t-cursos">
          <h2 id="t-cursos" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Mis cursos</h2>
          {portal.courses.length ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {portal.courses.map((c) => (
                <li key={c.id}>
                  <Link href={`/docente/estudiantes#curso-${c.id}`} className="block h-full rounded-2xl border border-line bg-ink-soft p-5 transition-colors hover:border-line-strong">
                    <p className="display text-[1.35rem] leading-tight">{c.title}</p>
                    <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                      <Users size={15} aria-hidden="true" /> {active(c.id)} {active(c.id) === 1 ? "estudiante activo" : "estudiantes activos"}
                    </p>
                    {c.status !== "published" && <p className="mt-1 text-xs text-muted">No publicado</p>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
              Aún no tienes cursos asignados. Cuando la academia te asigne uno, aparecerá aquí con sus estudiantes.
            </p>
          )}
        </section>

        <section aria-labelledby="t-clases">
          <h2 id="t-clases" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Próximas clases</h2>
          {sessions?.length ? (
            <ul className="mt-4 grid gap-3">
              {sessions.map((s) => (
                <li key={s.id} className="rounded-2xl border border-line p-4">
                  <p className="font-bold">{s.title}</p>
                  <p className="mt-1 text-sm text-muted">{s.course?.title ?? (s.student ? `Clase personalizada · ${s.student.name}` : "Clase")}</p>
                  <p className="mt-2 flex items-center gap-2 text-sm first-letter:uppercase">
                    <CalendarClock size={15} aria-hidden="true" className="text-brand" /> {dateTime(s.starts_at)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {s.meeting_url && new Date(s.starts_at).getTime() <= now + 15 * 60 * 1000 && (
                      <a href={s.meeting_url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                        <Video size={16} aria-hidden="true" /> Entrar
                      </a>
                    )}
                    <Link href={`/docente/clases/${s.id}`} className="btn btn-ghost btn-sm">Asistencia</Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">No tienes clases programadas.</p>
          )}
        </section>
      </div>
    </>
  );
}

export default function TeacherHome() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-surface" />}>
      <Overview />
    </Suspense>
  );
}

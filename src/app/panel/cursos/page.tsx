import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight, Award, PlayCircle } from "lucide-react";
import { requireUser } from "@/lib/panel";
import { WAITING_TEXT, type CourseWaiting } from "@/lib/student";

export const metadata: Metadata = { title: "Mis cursos", robots: { index: false } };

type Overview = {
  id: string;
  status: string;
  progressPercent: number;
  course: { id: string; title: string };
  certificate: { id: string; status: string } | null;
  progressSummary: { totalLessons: number; completedLessons: number; nextLesson: { id: string; title: string } | null; waiting?: CourseWaiting };
};

const STATUS: Record<string, string> = { active: "En curso", completed: "Terminado", paused: "En pausa", cancelled: "Cancelado" };

async function Courses() {
  const { supabase } = await requireUser("/panel/cursos");
  const { data } = await supabase.rpc("get_my_enrollment_overview");
  const list = ((data ?? []) as Overview[]).filter((e) => e.status !== "cancelled");

  if (!list.length) {
    return (
      <div className="flex flex-col items-start gap-5 rounded-3xl border border-dashed border-line-strong p-8">
        <p className="max-w-md text-lg">Todavía no tienes cursos. Cuando te inscribas, aquí estarán sus lecciones.</p>
        <Link href="/cursos" className="btn btn-primary">
          Explorar cursos <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {list.map((e) => {
        const pct = Math.max(0, Math.min(100, Math.round(e.progressPercent ?? 0)));
        const s = e.progressSummary;
        const waiting = e.status === "active" ? s?.waiting : null;
        const next = waiting ? null : s?.nextLesson;
        const href = next ? `/panel/cursos/${e.course.id}?leccion=${next.id}` : `/panel/cursos/${e.course.id}`;
        return (
          <li key={e.id} className="flex flex-col rounded-3xl border border-line bg-ink-soft p-6">
            <p className="text-xs font-bold tracking-[0.12em] text-muted uppercase">{STATUS[e.status] ?? e.status}</p>
            <h2 className="display mt-2 text-[1.75rem] leading-[0.95]">{e.course.title}</h2>
            <div className="mt-6 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progreso en ${e.course.title}`}>
                <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
              </div>
              <span className="w-11 text-right text-sm font-bold tabular-nums">{pct}%</span>
            </div>
            <p className="mt-2 text-sm text-muted">
              {s?.totalLessons ? `${s.completedLessons} de ${s.totalLessons} lecciones` : "Tu maestro está preparando las lecciones."}
            </p>
            {waiting && <p className="mt-4 text-sm font-semibold">{WAITING_TEXT[waiting]}</p>}
            {next && e.status !== "paused" && (
              <p className="mt-4 flex items-start gap-2 text-sm">
                <PlayCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
                <span>
                  <span className="text-muted">Sigue con: </span>
                  {next.title}
                </span>
              </p>
            )}
            <div className="mt-auto flex flex-wrap gap-3 pt-6">
              <Link href={e.status === "paused" ? "/panel/suscripcion" : href} className="btn btn-primary btn-sm">
                {e.status === "paused" ? "Reactivar" : waiting || e.status === "completed" ? "Entrar al aula" : pct > 0 ? "Continuar" : "Empezar"} <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {e.certificate?.status === "issued" && (
                <Link href={`/panel/certificados/${e.certificate.id}`} className="btn btn-ghost btn-sm">
                  <Award size={16} aria-hidden="true" /> Certificado
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function MyCoursesPage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mis cursos</h1>
      <Suspense fallback={<div className="h-56 animate-pulse rounded-3xl bg-surface" />}>
        <Courses />
      </Suspense>
    </>
  );
}

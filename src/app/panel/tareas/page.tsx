import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClipboardList } from "lucide-react";
import { dateTime, requireUser } from "@/lib/panel";
import { taskPassed } from "@/lib/student";
import { SUBMISSION_LABELS } from "@/lib/teacher-labels";

export const metadata: Metadata = { title: "Mis tareas", robots: { index: false } };

type Assignment = {
  id: string;
  title: string;
  due_at: string | null;
  max_score: number;
  submission_type: string;
  module_id: string | null;
  course: { title: string } | null;
};
type Submission = { assignment_id: string; status: string; score: number | null };

const nowMs = () => Date.now();

async function Tasks() {
  const { supabase, userId } = await requireUser("/panel/tareas");
  // La base solo devuelve tareas publicadas de cursos donde el estudiante está inscrito.
  const [{ data }, overview] = await Promise.all([
    supabase
    .from("assignments")
    .select("id,title,due_at,max_score,submission_type,module_id,course:courses!fk_assignments_course_id(title)")
    .eq("status", "published")
    .order("due_at", { ascending: true, nullsFirst: false })
    .limit(200)
    .returns<Assignment[]>(),
    supabase.rpc("get_my_enrollment_overview"),
  ]);
  const closed = new Set(((overview.data ?? []) as { progressSummary?: { closedModules?: string[] } }[]).flatMap((e) => e.progressSummary?.closedModules ?? []));
  const all = data ?? [];
  const list = all.filter((a) => !a.module_id || !closed.has(a.module_id));
  const later = all.length - list.length;
  const { data: subs } = list.length
    ? await supabase.from("assignment_submissions").select("assignment_id,status,score").eq("student_id", userId).in("assignment_id", list.map((a) => a.id)).returns<Submission[]>()
    : { data: [] as Submission[] };
  const sub = new Map((subs ?? []).map((s) => [s.assignment_id, s]));
  const now = nowMs();

  const again = (a: Assignment) => sub.get(a.id)?.status === "reviewed" && !taskPassed(sub.get(a.id), a.max_score);
  const pending = list.filter((a) => !sub.has(a.id) || again(a));
  const sent = list.filter((a) => sub.has(a.id) && !again(a));

  if (!all.length)
    return <p className="rounded-3xl border border-dashed border-line-strong p-8 text-lg">No tienes tareas por ahora. Cuando tu maestro publique una, aparecerá aquí.</p>;

  const Row = ({ a }: { a: Assignment }) => {
    const s = sub.get(a.id);
    const overdue = !s && a.due_at && new Date(a.due_at).getTime() < now;
    return (
      <li>
        <Link href={`/panel/tareas/${a.id}`} className="grid gap-3 rounded-2xl border border-line p-5 transition-colors hover:border-line-strong sm:grid-cols-[1fr_auto] sm:items-center">
          <span className="flex min-w-0 items-start gap-4">
            <ClipboardList size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
            <span className="min-w-0">
              <span className="block font-bold">{a.title}</span>
              <span className="block text-sm text-muted">
                {a.course?.title ?? "Curso"} · {SUBMISSION_LABELS[a.submission_type] ?? "Entrega"}
              </span>
              <span className={`mt-1 block text-sm first-letter:uppercase ${overdue ? "text-danger" : "text-muted"}`}>
                {a.due_at ? `${overdue ? "Venció" : "Entrega"}: ${dateTime(a.due_at)}` : "Sin fecha límite"}
              </span>
            </span>
          </span>
          <span className="text-sm font-bold sm:text-right">
            {s?.status === "reviewed" ? (
              <span className={again(a) ? "text-danger" : "text-success"}>
                {s.score ?? 0} / {a.max_score}
                {again(a) && <span className="block text-xs">Vuelve a entregarla</span>}
              </span>
            ) : s ? (
              <span className="text-muted">{s.status === "late" ? "Entregada tarde" : "Entregada"} · por calificar</span>
            ) : (
              <span className="text-brand">Por entregar</span>
            )}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <div className="grid gap-12">
      <section aria-labelledby="t-pend">
        <h2 id="t-pend" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Por entregar ({pending.length})</h2>
        {pending.length ? (
          <ul className="mt-4 grid gap-3">{pending.map((a) => <Row key={a.id} a={a} />)}</ul>
        ) : (
          <p className="mt-4 text-sm text-muted">¡Estás al día! No tienes tareas pendientes.</p>
        )}
        {later > 0 && (
          <p className="mt-4 text-sm text-muted">
            {later === 1 ? "1 tarea más se abrirá con su módulo." : `${later} tareas más se abrirán con sus módulos.`}
          </p>
        )}
      </section>
      {sent.length > 0 && (
        <section aria-labelledby="t-sent">
          <h2 id="t-sent" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Entregadas ({sent.length})</h2>
          <ul className="mt-4 grid gap-3">{sent.map((a) => <Row key={a.id} a={a} />)}</ul>
        </section>
      )}
    </div>
  );
}

export default function MyTasksPage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mis tareas</h1>
      <Suspense fallback={<div className="h-56 animate-pulse rounded-3xl bg-surface" />}>
        <Tasks />
      </Suspense>
    </>
  );
}

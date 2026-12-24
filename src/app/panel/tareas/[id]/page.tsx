import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Paperclip } from "lucide-react";
import { SubmissionForm } from "@/components/panel/submission-form";
import { dateTime, requireUser } from "@/lib/panel";
import { PASS_RATIO, taskPassed } from "@/lib/student";
import { SUBMISSION_LABELS } from "@/lib/teacher-labels";

export const metadata: Metadata = { title: "Tarea", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nowMs = () => Date.now();

type Assignment = {
  id: string;
  title: string;
  instructions: string | null;
  due_at: string | null;
  max_score: number;
  submission_type: string;
  course: { id: string; title: string } | null;
};
type Submission = {
  content: string | null;
  file_key: string | null;
  mime_type: string | null;
  status: string;
  submitted_at: string;
  score: number | null;
  feedback: string | null;
  reviewed_at: string | null;
};

async function Task({ params }: { params: PageProps<"/panel/tareas/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { supabase, userId } = await requireUser(`/panel/tareas/${id}`);
  const [{ data: a }, { data: s }] = await Promise.all([
    supabase
      .from("assignments")
      .select("id,title,instructions,due_at,max_score,submission_type,course:courses!fk_assignments_course_id(id,title)")
      .eq("id", id)
      .eq("status", "published")
      .maybeSingle<Assignment>(),
    supabase
      .from("assignment_submissions")
      .select("content,file_key,mime_type,status,submitted_at,score,feedback,reviewed_at")
      .eq("assignment_id", id)
      .eq("student_id", userId)
      .maybeSingle<Submission>(),
  ]);
  if (!a) notFound();

  const fileUrl = s?.file_key ? (await supabase.storage.from("assignment-submissions").createSignedUrl(s.file_key, 3600)).data?.signedUrl : null;
  const overdue = a.due_at && new Date(a.due_at).getTime() < nowMs();
  const reviewed = s?.status === "reviewed";
  const passed = taskPassed(s ?? undefined, a.max_score);
  const minimum = (a.max_score * PASS_RATIO).toLocaleString("es-CO", { maximumFractionDigits: 2 });

  return (
    <>
      <Link href="/panel/tareas" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-paper">
        <ArrowLeft size={16} aria-hidden="true" /> Mis tareas
      </Link>
      <p className="mt-6 text-xs font-bold tracking-[0.12em] text-brand uppercase">
        {a.course?.title ?? "Curso"} · {SUBMISSION_LABELS[a.submission_type] ?? "Entrega"}
      </p>
      <h1 className="mt-3 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">{a.title}</h1>
      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 text-sm">
        <div>
          <dt className="text-muted">Fecha límite</dt>
          <dd className={`font-bold first-letter:uppercase ${overdue && !s ? "text-danger" : ""}`}>{a.due_at ? dateTime(a.due_at) : "Sin fecha límite"}</dd>
        </div>
        <div>
          <dt className="text-muted">Nota máxima</dt>
          <dd className="font-bold tabular-nums">{a.max_score}</dd>
        </div>
        <div>
          <dt className="text-muted">Se aprueba con</dt>
          <dd className="font-bold tabular-nums">{minimum}</dd>
        </div>
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="t-inst">
          <h2 id="t-inst" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Instrucciones</h2>
          {a.instructions ? (
            <div className="mt-4 grid max-w-[68ch] gap-4 leading-relaxed">
              {a.instructions.split(/\n{2,}/).map((p, i) => (
                <p key={i} className="whitespace-pre-line">{p}</p>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-muted">Tu maestro no dejó instrucciones escritas. Si tienes dudas, pregúntale en clase.</p>
          )}
        </section>

        <section aria-labelledby="t-entrega" className="grid content-start gap-6">
          {s && (
            <div className="rounded-2xl border border-line bg-ink-soft p-5">
              <h2 id="t-entrega" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Tu entrega</h2>
              <p className="mt-2 text-sm first-letter:uppercase">
                {s.status === "late" ? "Entregada tarde" : "Entregada"} el {dateTime(s.submitted_at)}
              </p>
              {s.content && <p className="mt-3 max-h-48 overflow-y-auto rounded-xl bg-surface p-3 text-sm whitespace-pre-line">{s.content}</p>}
              {fileUrl && (
                <div className="mt-3 grid gap-2">
                  {s.mime_type?.startsWith("audio/") && <audio src={fileUrl} controls preload="metadata" className="w-full" />}
                  {s.mime_type?.startsWith("video/") && <video src={fileUrl} controls preload="metadata" playsInline className="w-full rounded-xl" />}
                  <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
                    <Paperclip size={15} aria-hidden="true" /> Ver archivo
                  </a>
                </div>
              )}
              {reviewed ? (
                <div className="mt-5 border-t border-line pt-5">
                  <p className="text-sm text-muted">Calificación</p>
                  <p className={`display mt-1 text-[2.5rem] ${passed ? "text-success" : "text-danger"}`}>
                    {s.score ?? 0}
                    <span className="text-[1.25rem] text-muted"> / {a.max_score}</span>
                  </p>
                  {!passed && <p className="mt-2 text-sm font-semibold">Necesitas al menos {minimum} para aprobarla. Corrígela y vuelve a entregarla.</p>}
                  {s.feedback && <p className="mt-3 text-sm whitespace-pre-line">{s.feedback}</p>}
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted">Tu maestro todavía no la califica. Puedes cambiarla mientras tanto.</p>
              )}
            </div>
          )}

          {!passed && (
            <div className="rounded-2xl border border-line p-5">
              {!s && <h2 id="t-entrega" className="mb-4 text-xs font-bold tracking-[0.12em] text-muted uppercase">Entregar</h2>}
              {s && <h3 className="mb-4 text-sm font-bold">{reviewed ? "Entregar de nuevo" : "Cambiar mi entrega"}</h3>}
              {overdue && <p className="mb-4 text-sm text-brand">La fecha límite ya pasó: tu entrega quedará marcada como tarde.</p>}
              <SubmissionForm assignmentId={a.id} userId={userId} type={a.submission_type} defaultText={s?.content ?? ""} resubmit={Boolean(s)} hasFile={Boolean(s?.file_key)} />
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export default function TaskPage(props: PageProps<"/panel/tareas/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
      <Task params={props.params} />
    </Suspense>
  );
}

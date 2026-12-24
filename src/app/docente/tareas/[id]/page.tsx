import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Paperclip } from "lucide-react";
import { AssignmentForm, AssignmentStatusButtons, ReviewForm } from "@/components/teacher/forms";
import { dateTime } from "@/lib/panel";
import { bogotaLocal, courseModules, teacherPortal } from "@/lib/teacher";
import { ASSIGNMENT_STATUS, SUBMISSION_LABELS, SUBMISSION_STATUS } from "@/lib/teacher-labels";

export const metadata: Metadata = { title: "Tarea", robots: { index: false } };

type Assignment = {
  id: string;
  course_id: string;
  module_id: string | null;
  title: string;
  instructions: string | null;
  submission_type: string;
  due_at: string | null;
  max_score: number;
  status: string;
  course: { title: string } | null;
};
type Submission = {
  id: string;
  status: string;
  content: string | null;
  file_key: string | null;
  mime_type: string | null;
  submitted_at: string;
  score: number | null;
  feedback: string | null;
  student: { id: string; name: string };
};

async function AssignmentDetail({ params }: { params: PageProps<"/docente/tareas/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await teacherPortal(`/docente/tareas/${id}`);
  // La base solo devuelve tareas de cursos de este maestro.
  const { data: a } = await supabase
    .from("assignments")
    .select("id,course_id,module_id,title,instructions,submission_type,due_at,max_score,status,course:courses(title)")
    .eq("id", id)
    .maybeSingle<Assignment>();
  if (!a) notFound();

  const [{ data: raw }, modules] = await Promise.all([
    supabase.rpc("get_assignment_submissions", { p_assignment_id: a.id }),
    courseModules(supabase, a.course_id),
  ]);
  const subs = (raw ?? []) as Submission[];
  // Enlaces temporales (1 hora) a los archivos privados de las entregas.
  const keys = subs.map((s) => s.file_key).filter((k): k is string => Boolean(k));
  const { data: signed } = keys.length
    ? await supabase.storage.from("assignment-submissions").createSignedUrls(keys, 3600)
    : { data: [] };
  const urlOf = (key: string | null) => (key ? signed?.find((s) => s.path === key)?.signedUrl : undefined);
  const [label, tone] = ASSIGNMENT_STATUS[a.status] ?? [a.status, "text-muted"];

  return (
    <div>
      <Link href={`/docente/tareas?curso=${a.course_id}`} className="text-sm font-bold text-muted hover:text-paper">← Tareas</Link>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">{a.title}</h1>
          <p className="mt-2 text-muted">
            {a.course?.title} · {SUBMISSION_LABELS[a.submission_type] ?? a.submission_type} · nota máxima {a.max_score}
            {a.due_at ? ` · entrega hasta ${dateTime(a.due_at)}` : ""} · <span className={`font-bold ${tone}`}>{label}</span>
          </p>
        </div>
        <AssignmentStatusButtons id={a.id} status={a.status} />
      </div>

      <div className="mt-12 grid gap-14 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="t-entregas">
          <h2 id="t-entregas" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Entregas ({subs.length})</h2>
          {subs.length ? (
            <ul className="mt-4 grid gap-4">
              {subs.map((s) => {
                const [sl, st] = SUBMISSION_STATUS[s.status] ?? [s.status, "text-muted"];
                const url = urlOf(s.file_key);
                return (
                  <li key={s.id} className="rounded-2xl border border-line bg-ink-soft p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-bold">{s.student.name}</p>
                      <p className="text-xs font-bold">
                        <span className={st}>{sl}</span>
                        <span className="ml-2 text-muted first-letter:uppercase">{dateTime(s.submitted_at)}</span>
                      </p>
                    </div>
                    {s.content && <p className="mt-3 text-sm whitespace-pre-line text-paper/90">{s.content}</p>}
                    {url && (
                      <>
                        {s.mime_type?.startsWith("audio/") && <audio controls src={url} className="mt-3 w-full" preload="none" />}
                        {s.mime_type?.startsWith("video/") && <video controls src={url} className="mt-3 w-full rounded-xl" preload="none" />}
                        <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline">
                          <Paperclip size={15} aria-hidden="true" /> Abrir archivo
                        </a>
                      </>
                    )}
                    <div className="mt-4 border-t border-line pt-4">
                      <ReviewForm submissionId={s.id} maxScore={Number(a.max_score)} score={s.score == null ? null : Number(s.score)} feedback={s.feedback} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
              {a.status === "published" ? "Nadie ha entregado todavía." : "Publica la tarea para que tus estudiantes puedan entregarla."}
            </p>
          )}
        </section>
        <section aria-labelledby="t-editar" className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="t-editar" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Editar tarea</h2>
          <div className="mt-4 rounded-2xl border border-line bg-ink-soft p-5">
            <AssignmentForm
              courseId={a.course_id}
              modules={modules}
              assignment={{ id: a.id, title: a.title, instructions: a.instructions, submission_type: a.submission_type, due_local: bogotaLocal(a.due_at), max_score: Number(a.max_score), module_id: a.module_id }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

export default function TeacherAssignmentPage({ params }: PageProps<"/docente/tareas/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
      <AssignmentDetail params={params} />
    </Suspense>
  );
}

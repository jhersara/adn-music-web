import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/teacher/action-form";
import { TextField } from "@/components/teacher/fields";
import { addGrade, completeEnrollment } from "@/lib/teacher-actions";
import { shortDate } from "@/lib/panel";
import { teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = { title: "Mis estudiantes", robots: { index: false } };

const STATUS: Record<string, string> = { active: "En curso", completed: "Terminó", paused: "En pausa", cancelled: "Cancelado" };
const num = (n: number) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(Number(n));

async function Students() {
  const { portal } = await teacherPortal("/docente/estudiantes");
  if (!portal.courses.length) {
    return <p className="rounded-2xl border border-dashed border-line-strong p-8 text-muted">Aún no tienes cursos asignados.</p>;
  }
  return (
    <div className="grid gap-14">
      {portal.courses.map((c) => {
        const list = portal.enrollments.filter((e) => e.courseId === c.id && e.status !== "cancelled");
        return (
          <section key={c.id} id={`curso-${c.id}`} aria-labelledby={`t-${c.id}`} className="scroll-mt-24">
            <h2 id={`t-${c.id}`} className="display text-[1.75rem]">{c.title}</h2>
            <p className="mt-1 text-sm text-muted">{list.length} {list.length === 1 ? "estudiante" : "estudiantes"}</p>
            {list.length ? (
              <ul className="mt-5 grid gap-3">
                {list.map((e) => (
                  <li key={e.id} className="rounded-2xl border border-line bg-ink-soft p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold">{e.student.name}</p>
                        <p className="text-sm text-muted">
                          {STATUS[e.status] ?? e.status} · desde {shortDate(e.enrolledAt)}
                        </p>
                      </div>
                      {e.status === "active" && (
                        <ActionForm
                          action={completeEnrollment}
                          submit="Marcar curso terminado"
                          pendingLabel="Guardando…"
                          buttonClass="btn btn-ghost btn-sm"
                          confirm={`¿Confirmas que ${e.student.name} terminó el curso? Se le emitirá el certificado.`}
                        >
                          <input type="hidden" name="enrollmentId" value={e.id} />
                        </ActionForm>
                      )}
                    </div>
                    {e.grades.length > 0 && (
                      <ul className="mt-4 grid gap-1 border-t border-line pt-3 text-sm">
                        {e.grades.map((g) => (
                          <li key={g.id} className="flex justify-between gap-4">
                            <span className="min-w-0 truncate">{g.title}</span>
                            <span className="shrink-0 font-bold tabular-nums">{num(g.score)} / {num(g.maxScore)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <details className="mt-4 group">
                      <summary className="cursor-pointer text-sm font-bold text-brand">Agregar nota</summary>
                      <div className="mt-3">
                        <ActionForm action={addGrade} submit="Guardar nota">
                          <input type="hidden" name="enrollmentId" value={e.id} />
                          <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
                            <TextField label="Qué calificas" name="title" required />
                            <TextField label="Nota" name="score" type="number" step="0.01" min={0} required />
                            <TextField label="Sobre" name="maxScore" type="number" step="0.01" min={0} defaultValue={10} required />
                          </div>
                          <TextField label="Comentario (opcional)" name="notes" />
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted">Todavía no hay estudiantes inscritos en este curso.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function TeacherStudentsPage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mis estudiantes</h1>
      <Suspense fallback={<div className="h-60 animate-pulse rounded-3xl bg-surface" />}>
        <Students />
      </Suspense>
    </>
  );
}

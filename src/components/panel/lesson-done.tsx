"use client";

import { useActionState } from "react";
import { CheckCircle2, Circle, RotateCcw } from "lucide-react";
import { useResultToast } from "@/components/toast";
import { setLessonDone } from "@/lib/student-actions";

/** Botón para marcar la lección como completada, o devolverla a pendiente. */
export function LessonDone({ lessonId, completed }: { lessonId: string; completed: boolean }) {
  const [state, run, pending] = useActionState(setLessonDone, null);
  useResultToast(state?.at, state?.ok, state?.message);
  return (
    <form action={run} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="lessonId" value={lessonId} />
      <input type="hidden" name="done" value={completed ? "0" : "1"} />
      {completed ? (
        <>
          <span className="inline-flex items-center gap-2 text-sm font-bold text-success">
            <CheckCircle2 size={18} aria-hidden="true" /> Completada
          </span>
          <button className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-paper" disabled={pending} aria-busy={pending}>
            <RotateCcw size={14} aria-hidden="true" /> {pending ? "Guardando…" : "Marcar como pendiente"}
          </button>
        </>
      ) : (
        <button className="btn btn-primary" disabled={pending} aria-busy={pending}>
          <Circle size={18} aria-hidden="true" /> {pending ? "Guardando…" : "Marcar como completada"}
        </button>
      )}
    </form>
  );
}

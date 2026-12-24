"use client";

import { useActionState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { useLessonClock } from "@/components/panel/use-lesson-clock";
import { useResultToast } from "@/components/toast";
import { setLessonDone } from "@/lib/student-actions";

/** Qué falta para completar la lección. La base lo vuelve a revisar al guardar. */
export type LessonGate =
  | { kind: "ready" }
  | { kind: "live" }
  | { kind: "empty" }
  | {
      kind: "time";
      needed: number;
      spent: number;
      /** player: cuenta con el video andando · reading: con la página a la vista · outside: el material se abre en otra pestaña. */
      mode: "player" | "reading" | "outside";
      media: "video" | "audio";
    };

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function CompleteButton({
  lessonId,
  disabled,
}: {
  lessonId: string;
  disabled?: boolean;
}) {
  const [state, run, pending] = useActionState(setLessonDone, null);
  useResultToast(state?.at, state?.ok, state?.message);
  return (
    <form action={run}>
      <input type="hidden" name="lessonId" value={lessonId} />
      <button
        className="btn btn-primary"
        disabled={disabled || pending}
        aria-busy={pending}
      >
        <Circle size={18} aria-hidden="true" />{" "}
        {pending ? "Guardando…" : "Marcar como completada"}
      </button>
    </form>
  );
}

function TimedButton({
  lessonId,
  gate,
}: {
  lessonId: string;
  gate: Extract<LessonGate, { kind: "time" }>;
}) {
  const { left, running, failed } = useLessonClock(lessonId, gate);
  const ready = left <= 0;
  const pct = gate.needed
    ? Math.min(100, ((gate.needed - left) / gate.needed) * 100)
    : 100;
  const doing =
    gate.mode === "player"
      ? gate.media === "audio"
        ? "Escucha el audio"
        : "Mira el video"
      : gate.mode === "outside"
        ? "Revisa el material"
        : "Lee la lección";
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <CompleteButton lessonId={lessonId} disabled={!ready} />
      {!ready && (
        <div className="w-60 text-sm text-muted">
          <p>
            {failed
              ? "Sin conexión: tu tiempo no se está guardando."
              : gate.mode === "player" && !running
                ? `${doing} para completarla.`
                : `${doing} para completarla. Faltan `}
            {!failed && !(gate.mode === "player" && !running) && (
              <span className="font-bold text-paper tabular-nums">
                {clock(left)}
              </span>
            )}
          </p>
          <span
            aria-hidden="true"
            className="mt-2 block h-1 overflow-hidden rounded-full bg-surface-2"
          >
            <span
              className="block h-full rounded-full bg-brand transition-[width] duration-1000 ease-linear"
              style={{ width: `${pct}%` }}
            />
          </span>
        </div>
      )}
      <span aria-live="polite" className="sr-only">
        {ready ? "Ya puedes marcar la lección como completada." : ""}
      </span>
    </div>
  );
}

/** Botón para completar la lección: se activa cuando el estudiante ya la vio. */
export function LessonDone({
  lessonId,
  completed,
  gate,
}: {
  lessonId: string;
  completed: boolean;
  gate: LessonGate;
}) {
  if (completed)
    return (
      <span className="inline-flex items-center gap-2 text-sm font-bold text-success">
        <CheckCircle2 size={18} aria-hidden="true" /> Completada
      </span>
    );
  if (gate.kind === "ready") return <CompleteButton lessonId={lessonId} />;
  if (gate.kind === "time")
    return <TimedButton lessonId={lessonId} gate={gate} />;
  return (
    <p className="max-w-[46ch] text-sm text-muted">
      {gate.kind === "live"
        ? "Podrás completarla cuando tu asistencia a la clase en vivo quede registrada."
        : "Podrás completarla cuando tu maestro suba el material."}
    </p>
  );
}

"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, LoaderCircle, RotateCcw, XCircle } from "lucide-react";
import { useResultToast } from "@/components/toast";
import { submitQuiz } from "@/lib/student-actions";

export type TakerQuestion = {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
};

/** Preguntas del cuestionario y, al enviar, el resultado con la nota. */
export function QuizTaker({
  moduleId,
  questions,
  passingScore,
  attemptsLeft,
}: {
  moduleId: string;
  questions: TakerQuestion[];
  passingScore: number;
  /** null = sin límite. */
  attemptsLeft: number | null;
}) {
  const [state, run, pending] = useActionState(submitQuiz, null);
  const [answered, setAnswered] = useState<Set<string>>(() => new Set());
  const [round, setRound] = useState(0);
  const [closedAt, setClosedAt] = useState<number | undefined>(undefined);
  useResultToast(
    state && !state.ok ? state.at : undefined,
    false,
    state?.message,
  );

  const result =
    state?.ok && state.result && state.at !== closedAt ? state.result : null;
  const missing = questions.length - answered.size;

  if (result)
    return (
      <div
        role="status"
        className={`grid gap-5 rounded-3xl border p-6 sm:p-8 ${result.passed ? "border-success/40 bg-success/10" : "border-line-strong bg-ink-soft"}`}
      >
        <div className="flex items-center gap-4">
          {result.passed ? (
            <CheckCircle2
              size={36}
              className="shrink-0 text-success"
              aria-hidden="true"
            />
          ) : (
            <XCircle
              size={36}
              className="shrink-0 text-muted"
              aria-hidden="true"
            />
          )}
          <div>
            <p className="text-[clamp(2.5rem,6vw,3.5rem)] leading-none font-black tracking-[-0.04em] tabular-nums">
              {result.score} %
            </p>
            <p className="mt-1 text-muted">
              Respondiste bien {result.correct} de {result.total}{" "}
              {result.total === 1 ? "pregunta" : "preguntas"}.
            </p>
          </div>
        </div>
        <p className="max-w-[60ch] text-[1.0625rem]">
          {result.passed
            ? "¡Aprobaste! Tu nota quedó guardada en Calificaciones."
            : `Para aprobar necesitas ${passingScore} %. Repasa las lecciones del módulo y vuelve a intentarlo.`}
        </p>
        {attemptsLeft !== 0 ? (
          <button
            type="button"
            onClick={() => {
              setClosedAt(state?.at);
              setAnswered(new Set());
              setRound((r) => r + 1);
            }}
            className="btn btn-ghost btn-sm justify-self-start"
          >
            <RotateCcw size={16} aria-hidden="true" />{" "}
            {result.passed ? "Presentarlo otra vez" : "Intentar de nuevo"}
          </button>
        ) : (
          <p className="text-sm text-muted">
            Ya usaste todos los intentos de este cuestionario.
          </p>
        )}
      </div>
    );

  if (attemptsLeft === 0)
    return (
      <p className="rounded-2xl border border-dashed border-line-strong p-6 text-muted">
        Ya usaste todos los intentos de este cuestionario. Si necesitas otro,
        escríbele a tu maestro.
      </p>
    );

  return (
    <form
      key={round}
      action={run}
      onChange={(e) => {
        const t: EventTarget = e.target;
        if (
          t instanceof HTMLInputElement &&
          t.type === "radio" &&
          t.name.startsWith("q_")
        )
          setAnswered((s) => new Set(s).add(t.name));
      }}
      className="grid gap-8"
    >
      <input type="hidden" name="moduleId" value={moduleId} />
      <ol className="grid gap-8">
        {questions.map((q, i) => (
          <li key={q.id}>
            <fieldset className="grid gap-3">
              <legend className="mb-3 flex gap-3 text-[1.0625rem] leading-snug font-bold">
                <span className="font-mono text-sm text-muted tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="whitespace-pre-line">{q.prompt}</span>
              </legend>
              {q.options.map((o) => (
                <label
                  key={o.id}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line px-4 py-3.5 transition-colors hover:border-line-strong has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand"
                >
                  <input
                    type="radio"
                    name={`q_${q.id}`}
                    value={o.id}
                    className="mt-1 size-4 shrink-0 accent-[var(--color-brand)]"
                    disabled={pending}
                  />
                  <span className="min-w-0 whitespace-pre-line">{o.text}</span>
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <button
          className="btn btn-primary"
          disabled={pending || missing > 0}
          aria-busy={pending}
        >
          {pending ? (
            <>
              <LoaderCircle
                size={18}
                className="animate-spin"
                aria-hidden="true"
              />{" "}
              Enviando…
            </>
          ) : (
            "Enviar respuestas"
          )}
        </button>
        <p className="text-sm text-muted" aria-live="polite">
          {missing > 0
            ? `Te ${missing === 1 ? "falta 1 pregunta" : `faltan ${missing} preguntas`} por responder.`
            : "Listo para enviar."}
        </p>
      </div>
    </form>
  );
}

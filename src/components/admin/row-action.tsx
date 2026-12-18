"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { useResultToast } from "@/components/toast";
import { IDLE, type ActionState } from "@/lib/admin/shared";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

const TONES = {
  neutral: "text-muted hover:text-paper",
  brand: "text-brand hover:text-brand-hover",
  danger: "text-muted hover:text-danger",
} as const;

/**
 * Botón de una fila de tabla que ejecuta una Server Action.
 * `confirm` pide confirmación; `ask` pide un texto (por ejemplo, un motivo) antes de enviar.
 * El resultado sale como aviso emergente.
 */
export function RowAction({
  action,
  fields,
  children,
  confirm,
  ask,
  tone = "neutral",
}: {
  action: Action;
  fields: Record<string, string>;
  children: ReactNode;
  confirm?: string;
  ask?: { name: string; question: string; required?: boolean };
  tone?: keyof typeof TONES;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  useResultToast(state.status === "idle" ? undefined : state.at, state.status === "ok", state.message);
  return (
    <form
      className="inline-flex flex-col items-start"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        if (ask) {
          const answer = window.prompt(ask.question, "");
          if (answer === null) return;
          if (ask.required && !answer.trim()) return;
          data.set(ask.name, answer.trim());
        }
        startTransition(() => formAction(data));
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap disabled:opacity-60 ${TONES[tone]}`}
      >
        {pending && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
        {children}
      </button>
    </form>
  );
}

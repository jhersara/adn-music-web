"use client";

import { useActionState, type ReactNode } from "react";
import { useResultToast } from "@/components/toast";
import type { PanelState } from "@/lib/panel-actions";

type Action = (state: PanelState, fd: FormData) => Promise<PanelState>;

/** Formulario con aviso emergente del resultado. `confirm` pide confirmación antes de enviar. */
export function ActionForm({
  action,
  children,
  submit,
  pendingLabel = "Guardando…",
  confirm,
  className = "grid gap-3",
  buttonClass = "btn btn-primary btn-sm",
}: {
  action: Action;
  children?: ReactNode;
  submit: string;
  pendingLabel?: string;
  confirm?: string;
  className?: string;
  buttonClass?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  useResultToast(state?.at, state?.ok, state?.message);
  return (
    <form
      action={run}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button className={buttonClass} disabled={pending} aria-busy={pending}>
          {pending ? pendingLabel : submit}
        </button>
      </div>
    </form>
  );
}

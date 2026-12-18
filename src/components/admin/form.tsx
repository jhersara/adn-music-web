"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { useResultToast } from "@/components/toast";
import { IDLE, type ActionState } from "@/lib/admin/shared";

type Action = (prev: ActionState, data: FormData) => Promise<ActionState>;

const control =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 text-[15px] placeholder:text-muted-2 transition-colors hover:border-muted-2 focus:border-paper focus:outline-none aria-[invalid=true]:border-danger disabled:opacity-60";

const PendingContext = createContext(false);
/** true mientras la acción del formulario que lo contiene está en curso. */
export const usePending = () => useContext(PendingContext);

/**
 * Formulario de Server Action con mensaje de resultado accesible.
 * Envía con onSubmit (no con la prop action) para que React no vacíe los campos
 * cuando hay errores de validación. `onDone` se llama cuando la acción termina bien.
 */
export function ActionForm({
  action,
  children,
  className = "",
  onDone,
  resetOnSuccess = false,
}: {
  action: Action;
  children: (state: ActionState) => ReactNode;
  className?: string;
  onDone?: () => void;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  const formRef = useRef<HTMLFormElement>(null);
  const lastAt = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (state.status === "ok" && state.at !== lastAt.current) {
      lastAt.current = state.at;
      if (resetOnSuccess) formRef.current?.reset();
      onDone?.();
    }
  }, [state, onDone, resetOnSuccess]);

  return (
    <PendingContext value={pending}>
      <form
        ref={formRef}
        className={className}
        noValidate
        aria-busy={pending || undefined}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          startTransition(() => formAction(data));
        }}
      >
        {children(state)}
        <FormMessage state={state} />
      </form>
    </PendingContext>
  );
}

/** El resultado de la acción sale como aviso emergente; los errores de cada campo siguen junto al campo. */
export function FormMessage({ state }: { state: ActionState }) {
  useResultToast(state.status === "idle" ? undefined : state.at, state.status === "ok", state.message);
  return null;
}

function FieldShell({
  id,
  label,
  hint,
  error,
  children,
  className = "",
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid content-start gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-e`} className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-h`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type Common = { name: string; label: string; hint?: ReactNode; state?: ActionState; className?: string };

const a11y = (id: string, error?: string, hint?: ReactNode) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-e` : hint ? `${id}-h` : undefined,
});

export function TextInput({
  name,
  label,
  hint,
  state,
  className,
  ...rest
}: Common & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const id = `a-${name}-${useId().replace(/:/g, "")}`;
  const error = state?.fields?.[name]?.[0];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <input name={name} className={`${control} h-11`} {...a11y(id, error, hint)} {...rest} />
    </FieldShell>
  );
}

export function TextArea({
  name,
  label,
  hint,
  state,
  className,
  rows = 5,
  ...rest
}: Common & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  const id = `a-${name}-${useId().replace(/:/g, "")}`;
  const error = state?.fields?.[name]?.[0];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <textarea name={name} rows={rows} className={`${control} py-2.5 leading-relaxed`} {...a11y(id, error, hint)} {...rest} />
    </FieldShell>
  );
}

export function Select({
  name,
  label,
  hint,
  state,
  className,
  options,
  ...rest
}: Common & { options: { value: string; label: string }[] } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "name">) {
  const id = `a-${name}-${useId().replace(/:/g, "")}`;
  const error = state?.fields?.[name]?.[0];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <select name={name} className={`${control} h-11 pr-8`} {...a11y(id, error, hint)} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function Toggle({
  name,
  label,
  description,
  defaultChecked,
}: {
  name: string;
  label: string;
  description?: string;
  defaultChecked?: boolean;
}) {
  const id = `a-${name}-${useId().replace(/:/g, "")}`;
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3.5 hover:border-line-strong">
      <input id={id} name={name} type="checkbox" defaultChecked={defaultChecked} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-surface-3 transition-colors peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-paper after:transition-transform peer-checked:after:translate-x-4"
      />
      <span className="grid gap-0.5">
        <span className="text-sm font-semibold">{label}</span>
        {description && <span className="text-xs text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function Submit({ children, pending = "Guardando…", variant = "primary", className = "" }: {
  children: ReactNode;
  pending?: string;
  variant?: "primary" | "ghost" | "danger";
  className?: string;
}) {
  const busy = usePending();
  const styles = {
    primary: "btn-primary",
    ghost: "btn-ghost",
    danger: "border-danger/50 text-danger hover:bg-danger/10",
  }[variant];
  return (
    <button type="submit" disabled={busy} aria-disabled={busy} className={`btn btn-sm ${styles} disabled:opacity-60 ${className}`}>
      {busy ? (
        <>
          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> {pending}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** Botón que pide confirmación antes de enviar (para borrar o desactivar). */
export function ConfirmSubmit({
  children,
  question,
  pending = "Procesando…",
  className = "",
}: {
  children: ReactNode;
  question: string;
  pending?: string;
  className?: string;
}) {
  const busy = usePending();
  return (
    <button
      type="submit"
      disabled={busy}
      onClick={(e) => {
        if (!window.confirm(question)) e.preventDefault();
      }}
      className={`inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-danger disabled:opacity-60 ${className}`}
    >
      {busy ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : null}
      {busy ? pending : children}
    </button>
  );
}

/** Interruptor pequeño para abrir/cerrar formularios en línea. */
export function useDisclosure(initial = false) {
  const [open, setOpen] = useState(initial);
  return { open, show: () => setOpen(true), hide: () => setOpen(false), toggle: () => setOpen((v) => !v) };
}

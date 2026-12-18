"use client";

import { useActionState, useId, useState } from "react";
import { Lock } from "lucide-react";
import { enrollFreeModality, startCheckout } from "@/lib/payments-actions";

export function CheckoutForm({ courseId, slug, free }: { courseId: string; slug: string; free: boolean }) {
  const [state, action, pending] = useActionState(startCheckout, null);
  const [showCode, setShowCode] = useState(false);
  const codeId = useId();

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="slug" value={slug} />
      {!free &&
        (showCode ? (
          <div className="grid gap-1.5">
            <label htmlFor={codeId} className="text-sm font-semibold">Código de descuento</label>
            <input
              id={codeId}
              name="discountCode"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              className="h-11 rounded-xl border border-line-strong bg-surface px-3.5 font-mono text-sm uppercase focus:border-paper focus:outline-none"
            />
          </div>
        ) : (
          <button type="button" onClick={() => setShowCode(true)} className="justify-self-start text-sm font-semibold text-muted underline-offset-2 hover:text-paper hover:underline">
            ¿Tienes un código de descuento?
          </button>
        ))}
      <button className="btn btn-primary" disabled={pending} aria-busy={pending}>
        {pending ? "Preparando…" : free ? "Inscribirme gratis" : "Pagar e inscribirme"}
      </button>
      {state?.error && (
        <p key={state.at} role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">
          {state.error}
        </p>
      )}
      {!free && (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Lock size={13} aria-hidden="true" /> Pago seguro con Wompi: PSE, Nequi, tarjeta y Bancolombia.
        </p>
      )}
    </form>
  );
}

/** Botón para inscribirse gratis en una modalidad. */
export function FreeModalityForm({ courseId, slug, modality }: { courseId: string; slug: string; modality: string }) {
  const [state, action, pending] = useActionState(enrollFreeModality, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="modality" value={modality} />
      <button className="btn btn-primary w-full" disabled={pending} aria-busy={pending}>
        {pending ? "Inscribiendo…" : "Inscribirme gratis"}
      </button>
      {state?.error && (
        <p key={state.at} role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}

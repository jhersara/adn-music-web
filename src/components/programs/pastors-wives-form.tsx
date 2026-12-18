"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Field, FormAlert, SubmitButton } from "@/components/auth/ui";
import { requestPastorsWivesProgram, type ProgramFormState } from "@/lib/programs-actions";

export function PastorsWivesForm() {
  const [state, action] = useActionState<ProgramFormState, FormData>(requestPastorsWivesProgram, { status: "idle" });
  const f = state.fields ?? {};
  const v = state.values ?? {};

  if (state.status === "ok") {
    return (
      <div role="status" className="rounded-3xl border border-success/40 bg-success/10 p-8">
        <CheckCircle2 size={28} className="text-success" aria-hidden="true" />
        <p className="display mt-4 text-[1.75rem]">Recibimos tu solicitud.</p>
        <p className="mt-3 text-muted">Nuestro equipo la revisará y te escribirá al correo que dejaste para contarte los siguientes pasos.</p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5 rounded-3xl border border-line bg-ink-soft p-6 md:p-8" noValidate>
      {state.message && <FormAlert>{state.message}</FormAlert>}
      <Field label="Nombre completo" name="name" autoComplete="name" required defaultValue={v.name} errors={f.name} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Correo" name="email" type="email" autoComplete="email" required defaultValue={v.email} errors={f.email} />
        <Field label="Celular (opcional)" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} errors={f.phone} />
      </div>
      <Field label="Iglesia o comunidad (opcional)" name="church" defaultValue={v.church} errors={f.church} />
      <div className="grid gap-2">
        <label htmlFor="f-message" className="text-sm font-bold">
          ¿Qué te gustaría aprender? (opcional)
        </label>
        <textarea
          id="f-message"
          name="message"
          rows={4}
          maxLength={3000}
          defaultValue={v.message}
          className="rounded-xl border border-line-strong bg-surface px-4 py-3 text-[16px] placeholder:text-muted-2 focus:border-paper focus:outline-none"
        />
        {f.message && <p className="text-sm text-danger">{f.message[0]}</p>}
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-2">
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" name="privacy" required defaultChecked={v.privacy === "on"} aria-invalid={f.privacy ? true : undefined} className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]" />
          <span>
            Autorizo el tratamiento de mis datos para responder esta solicitud, según la{" "}
            <Link href="/privacidad" className="font-bold text-paper underline-offset-2 hover:underline">
              política de privacidad
            </Link>
            .
          </span>
        </label>
        {f.privacy && <p className="text-sm text-danger">{f.privacy[0]}</p>}
      </div>
      <SubmitButton pending="Enviando…">
        <Send size={18} aria-hidden="true" /> Enviar solicitud
      </SubmitButton>
    </form>
  );
}

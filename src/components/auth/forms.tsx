"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { type FormState, requestPasswordReset, signIn, signUp, updatePassword } from "@/lib/auth/actions";
import { Field, FormAlert, SubmitButton } from "./ui";

const initial: FormState = { status: "idle" };
const COUNTRIES = ["Colombia", "Venezuela", "Ecuador", "Perú", "México", "Panamá", "Chile", "Argentina", "Estados Unidos", "España", "Otro"];

function useNext() {
  return useSearchParams().get("next") ?? "";
}

function CheckEmail({ email, children }: { email?: string; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-3xl border border-line bg-surface p-7">
      <MailCheck size={28} className="text-brand" aria-hidden="true" />
      <p className="mt-4 text-lg font-bold">Revisa tu correo</p>
      <p className="mt-2 text-muted">
        Enviamos un enlace a <strong className="break-all text-paper">{email}</strong>. {children}
      </p>
    </div>
  );
}

export function RegisterForm() {
  const next = useNext();
  const [state, action] = useActionState(signUp, initial);
  const f = state.fields ?? {};
  const v = state.values ?? {};

  if (state.status === "check-email") {
    return (
      <CheckEmail email={state.message}>
        Ábrelo para confirmar tu cuenta y continuar. Si no lo ves, revisa la carpeta de spam.
      </CheckEmail>
    );
  }

  return (
    <form action={action} noValidate className="grid gap-5">
      <input type="hidden" name="next" value={next} />
      {state.message && <FormAlert>{state.message}</FormAlert>}
      <Field label="Nombre completo" name="name" autoComplete="name" required defaultValue={v.name} errors={f.name} />
      <Field label="Correo" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={v.email} errors={f.email} />
      <Field label="Celular" name="phone" type="tel" autoComplete="tel" inputMode="tel" required placeholder="300 123 4567" defaultValue={v.phone} errors={f.phone} hint="Para avisarte de tus clases." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Ciudad" name="city" autoComplete="address-level2" required defaultValue={v.city} errors={f.city} />
        <div className="grid gap-2">
          <label htmlFor="f-country" className="text-sm font-bold">
            País
          </label>
          <select
            id="f-country"
            name="country"
            autoComplete="country-name"
            defaultValue={v.country ?? "Colombia"}
            className="h-12 rounded-xl border border-line-strong bg-surface px-4 text-[16px] focus:border-paper focus:outline-none"
          >
            {COUNTRIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <Field label="Contraseña" name="password" type="password" autoComplete="new-password" required errors={f.password} hint="Mínimo 8 caracteres, con letras y números." />
      <Field label="Confirma la contraseña" name="confirm" type="password" autoComplete="new-password" required errors={f.confirm} />
      <div className="grid gap-2">
        <label className="flex items-start gap-3 text-sm text-muted">
          <input
            type="checkbox"
            name="terms"
            required
            defaultChecked={v.terms === "on"}
            aria-invalid={f.terms ? true : undefined}
            aria-describedby={f.terms ? "f-terms-error" : undefined}
            className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]"
          />
          <span>
            Acepto los{" "}
            <Link href="/terminos" className="font-bold text-paper underline-offset-2 hover:underline">
              términos
            </Link>{" "}
            y autorizo el tratamiento de mis datos según la{" "}
            <Link href="/privacidad" className="font-bold text-paper underline-offset-2 hover:underline">
              política de privacidad
            </Link>
            .
          </span>
        </label>
        {f.terms && (
          <p id="f-terms-error" className="text-sm text-danger">
            {f.terms[0]}
          </p>
        )}
      </div>
      <SubmitButton pending="Creando tu cuenta…">Crear mi cuenta</SubmitButton>
      <p className="text-center text-sm text-muted">
        ¿Ya tienes cuenta?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-bold text-paper hover:text-brand">
          Inicia sesión
        </Link>
      </p>
    </form>
  );
}

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const linkError = params.get("error") === "enlace";
  const [state, action] = useActionState(signIn, initial);
  const f = state.fields ?? {};

  return (
    <form action={action} noValidate className="grid gap-5">
      <input type="hidden" name="next" value={next} />
      {state.message ? (
        <FormAlert>{state.message}</FormAlert>
      ) : linkError ? (
        <FormAlert>El enlace no es válido o ya venció. Inicia sesión o pide uno nuevo.</FormAlert>
      ) : null}
      <Field label="Correo" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} errors={f.email} />
      <Field label="Contraseña" name="password" type="password" autoComplete="current-password" required errors={f.password} />
      <Link href="/recuperar" className="-mt-2 w-fit text-sm font-bold text-muted hover:text-paper">
        ¿Olvidaste tu contraseña?
      </Link>
      <SubmitButton pending="Entrando…">Iniciar sesión</SubmitButton>
      <p className="text-center text-sm text-muted">
        ¿Aún no tienes cuenta?{" "}
        <Link href={next ? `/registro?next=${encodeURIComponent(next)}` : "/registro"} className="font-bold text-paper hover:text-brand">
          Créala aquí
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordReset, initial);
  if (state.status === "sent") {
    return <CheckEmail email={state.message}>Si hay una cuenta con ese correo, el enlace te permite crear una contraseña nueva.</CheckEmail>;
  }
  return (
    <form action={action} noValidate className="grid gap-5">
      <Field label="Correo" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} errors={state.fields?.email} />
      <SubmitButton pending="Enviando…">Enviar enlace</SubmitButton>
      <Link href="/login" className="text-center text-sm font-bold text-muted hover:text-paper">
        Volver a iniciar sesión
      </Link>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action] = useActionState(updatePassword, initial);
  const f = state.fields ?? {};
  return (
    <form action={action} noValidate className="grid gap-5">
      {state.message && <FormAlert>{state.message}</FormAlert>}
      <Field label="Contraseña nueva" name="password" type="password" autoComplete="new-password" required errors={f.password} hint="Mínimo 8 caracteres, con letras y números." />
      <Field label="Confirma la contraseña" name="confirm" type="password" autoComplete="new-password" required errors={f.confirm} />
      <SubmitButton pending="Guardando…">Guardar contraseña</SubmitButton>
    </form>
  );
}

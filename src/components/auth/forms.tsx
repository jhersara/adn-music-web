"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { AtSign, KeyRound, LockKeyhole, MapPin, Phone, UserRound } from "lucide-react";
import {
  type FormState,
  requestPasswordReset,
  resendCode,
  resetWithCode,
  signIn,
  signInWithGoogle,
  signUp,
  updatePassword,
  verifySignupCode,
} from "@/lib/auth/actions";
import { Field, FormAlert, GoogleButton, OrDivider, OtpInput, ResendCode, SelectField, SubmitButton } from "./ui";

const initial: FormState = { status: "idle" };
const COUNTRIES = ["Colombia", "Venezuela", "Ecuador", "Perú", "México", "Panamá", "Chile", "Argentina", "Estados Unidos", "España", "Otro"];
/** Se activa con NEXT_PUBLIC_AUTH_GOOGLE=true cuando Google ya está configurado en Supabase. */
const GOOGLE = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "true";

function useNext() {
  return useSearchParams().get("next") ?? "";
}

function SentTo({ email, children }: { email?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-line bg-ink-soft p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
        <AtSign size={18} aria-hidden="true" />
      </span>
      <p className="text-sm text-muted">
        Enviamos un código de 6 dígitos a <strong className="break-all text-paper">{email}</strong>. {children}
      </p>
    </div>
  );
}

/** Paso 2 del registro (y del inicio de sesión si la cuenta no está confirmada): escribir el código. */
function VerifySignup({ email, next }: { email: string; next: string }) {
  const [state, action] = useActionState(verifySignupCode, { status: "verify", message: email } as FormState);
  return (
    <form action={action} noValidate className="grid gap-6">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <SentTo email={email}>Escríbelo aquí para activar tu cuenta.</SentTo>
      <OtpInput errors={state.fields?.token} autoSubmit />
      <SubmitButton pending="Verificando…">Activar mi cuenta</SubmitButton>
      <ResendCode onResend={() => resendCode("signup", email)} />
    </form>
  );
}

export function RegisterForm() {
  const next = useNext();
  const [state, action] = useActionState(signUp, initial);
  const f = state.fields ?? {};
  const v = state.values ?? {};

  if (state.status === "verify" && state.message) return <VerifySignup email={state.message} next={v.next ?? next} />;

  return (
    <div className="grid gap-6">
      {GOOGLE && (
        <>
          <GoogleButton action={signInWithGoogle} next={next} />
          <OrDivider />
        </>
      )}
      <form action={action} noValidate className="grid gap-5">
        <input type="hidden" name="next" value={next} />
        {state.message && <FormAlert>{state.message}</FormAlert>}
        <Field label="Nombre completo" name="name" icon={UserRound} autoComplete="name" required defaultValue={v.name} errors={f.name} />
        <Field label="Correo" name="email" type="email" icon={AtSign} autoComplete="email" inputMode="email" required defaultValue={v.email} errors={f.email} />
        <Field label="Celular" name="phone" type="tel" icon={Phone} autoComplete="tel" inputMode="tel" required placeholder="300 123 4567" defaultValue={v.phone} errors={f.phone} hint="Para avisarte de tus clases." />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Ciudad" name="city" icon={MapPin} autoComplete="address-level2" required defaultValue={v.city} errors={f.city} />
          <SelectField label="País" name="country" options={COUNTRIES} defaultValue={v.country ?? "Colombia"} autoComplete="country-name" />
        </div>
        <Field label="Contraseña" name="password" type="password" icon={LockKeyhole} autoComplete="new-password" required errors={f.password} hint="Mínimo 8 caracteres, con letras y números." />
        <Field label="Confirma la contraseña" name="confirm" type="password" icon={LockKeyhole} autoComplete="new-password" required errors={f.confirm} />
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
      </form>
      <p className="text-center text-sm text-muted">
        ¿Ya tienes cuenta?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-bold text-paper hover:text-brand">
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const linkError = params.get("error");
  const [state, action] = useActionState(signIn, initial);
  const f = state.fields ?? {};

  if (state.status === "verify" && state.message) {
    return (
      <div className="grid gap-5">
        <FormAlert tone="info">Tu cuenta aún no está activada. Te enviamos un código nuevo para activarla.</FormAlert>
        <VerifySignup email={state.message} next={state.values?.next || next} />
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      {GOOGLE && (
        <>
          <GoogleButton action={signInWithGoogle} next={next} />
          <OrDivider />
        </>
      )}
      <form action={action} noValidate className="grid gap-5">
        <input type="hidden" name="next" value={next} />
        {state.message ? (
          <FormAlert>{state.message}</FormAlert>
        ) : linkError === "google" ? (
          <FormAlert>No pudimos entrar con Google. Inténtalo de nuevo o usa tu correo.</FormAlert>
        ) : linkError ? (
          <FormAlert>El enlace no es válido o ya venció. Inicia sesión o pide un código nuevo.</FormAlert>
        ) : null}
        <Field label="Correo" name="email" type="email" icon={AtSign} autoComplete="email" inputMode="email" required defaultValue={state.values?.email} errors={f.email} />
        <div className="grid gap-2">
          <Field label="Contraseña" name="password" type="password" icon={LockKeyhole} autoComplete="current-password" required errors={f.password} />
          <Link href="/recuperar" className="w-fit justify-self-end text-sm font-bold text-muted hover:text-paper">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <SubmitButton pending="Entrando…">Iniciar sesión</SubmitButton>
      </form>
      <p className="text-center text-sm text-muted">
        ¿Aún no tienes cuenta?{" "}
        <Link href={next ? `/registro?next=${encodeURIComponent(next)}` : "/registro"} className="font-bold text-paper hover:text-brand">
          Créala aquí
        </Link>
      </p>
    </div>
  );
}

/** Paso 2 de la recuperación: código + contraseña nueva, todo en la misma pestaña. */
function ResetWithCode({ email }: { email: string }) {
  const [state, action] = useActionState(resetWithCode, { status: "sent", message: email } as FormState);
  const f = state.fields ?? {};
  return (
    <form action={action} noValidate className="grid gap-6">
      <input type="hidden" name="email" value={email} />
      <SentTo email={email}>Escríbelo aquí y elige tu contraseña nueva.</SentTo>
      <OtpInput errors={f.token} />
      <Field label="Contraseña nueva" name="password" type="password" icon={LockKeyhole} autoComplete="new-password" required errors={f.password} hint="Mínimo 8 caracteres, con letras y números." />
      <Field label="Confirma la contraseña" name="confirm" type="password" icon={LockKeyhole} autoComplete="new-password" required errors={f.confirm} />
      <SubmitButton pending="Guardando…">Guardar y entrar</SubmitButton>
      <ResendCode onResend={() => resendCode("recovery", email)} />
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordReset, initial);
  if (state.status === "sent" && state.message) return <ResetWithCode email={state.message} />;
  return (
    <form action={action} noValidate className="grid gap-5">
      {state.message && <FormAlert>{state.message}</FormAlert>}
      <Field label="Correo" name="email" type="email" icon={AtSign} autoComplete="email" inputMode="email" required defaultValue={state.values?.email} errors={state.fields?.email} />
      <SubmitButton pending="Enviando…">
        <KeyRound size={18} aria-hidden="true" /> Enviarme un código
      </SubmitButton>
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
      <Field label="Contraseña nueva" name="password" type="password" icon={LockKeyhole} autoComplete="new-password" required errors={f.password} hint="Mínimo 8 caracteres, con letras y números." />
      <Field label="Confirma la contraseña" name="confirm" type="password" icon={LockKeyhole} autoComplete="new-password" required errors={f.confirm} />
      <SubmitButton pending="Guardando…">Guardar contraseña</SubmitButton>
    </form>
  );
}

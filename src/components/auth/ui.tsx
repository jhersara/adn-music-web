"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ClipboardEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, LoaderCircle, type LucideIcon } from "lucide-react";

const inputBase =
  "h-13 w-full rounded-2xl border border-line-strong bg-ink-soft text-[16px] transition-[border-color,box-shadow] duration-150 placeholder:text-muted-2 hover:border-paper/40 focus:border-brand focus:shadow-[0_0_0_4px_rgb(255_90_0/0.16)] focus:outline-none aria-[invalid=true]:border-danger";

export function Field({
  label,
  name,
  errors,
  hint,
  icon: Icon,
  type = "text",
  ...input
}: {
  label: string;
  name: string;
  errors?: string[];
  hint?: ReactNode;
  icon?: LucideIcon;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${name}`;
  const errId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [errors?.length ? errId : null, hint ? hintId : null]
      .filter(Boolean)
      .join(" ") || undefined;
  const isPassword = type === "password";
  const [shown, setShown] = useState(false);

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-2"
          />
        )}
        <input
          id={id}
          name={name}
          type={isPassword && shown ? "text" : type}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={describedBy}
          className={`${inputBase} ${Icon ? "pl-11" : "pl-4"} ${isPassword ? "pr-12" : "pr-4"}`}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={shown}
            className="absolute top-1/2 right-1.5 grid size-10 -translate-y-1/2 place-items-center rounded-xl text-muted hover:bg-surface-3 hover:text-paper"
          >
            {shown ? (
              <EyeOff size={18} aria-hidden="true" />
            ) : (
              <Eye size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {hint && !errors?.length && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {errors?.length ? (
        <p id={errId} className="text-sm text-danger">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export function SelectField({
  label,
  name,
  options,
  defaultValue,
  autoComplete,
}: {
  label: string;
  name: string;
  options: string[];
  defaultValue?: string;
  autoComplete?: string;
}) {
  return (
    <div className="grid gap-2">
      <label htmlFor={`f-${name}`} className="text-sm font-bold">
        {label}
      </label>
      <select
        id={`f-${name}`}
        name={name}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        className={`${inputBase} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22 fill=%22none%22><path d=%22M1 1.5l5 5 5-5%22 stroke=%22%23a8a39b%22 stroke-width=%221.6%22/></svg>')] bg-[length:12px_8px] bg-[position:right_1rem_center] bg-no-repeat px-4`}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );
}

export function SubmitButton({
  children,
  pending: label,
}: {
  children: ReactNode;
  pending: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="btn btn-primary h-13 w-full text-[15px]"
    >
      {pending ? (
        <>
          <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />{" "}
          {label}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function FormAlert({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "info";
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-2xl border px-4 py-3 text-sm ${tone === "error" ? "border-danger/40 bg-danger/10" : "border-brand/40 bg-brand-soft"}`}
    >
      {children}
    </p>
  );
}

/** Separador «o» entre Google y el formulario de correo. */
export function OrDivider({
  children = "o con tu correo",
}: {
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 text-xs font-bold tracking-wide text-muted-2 uppercase">
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
      {children}
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

function GooglePending() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="flex h-13 w-full items-center justify-center gap-3 rounded-full border border-line-strong bg-paper text-[15px] font-extrabold text-ink transition-colors hover:bg-white disabled:opacity-70"
    >
      {pending ? (
        <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
      ) : (
        <GoogleMark />
      )}
      Continuar con Google
    </button>
  );
}

/** Botón de Google. Es su propio formulario para no mezclarse con el de correo. */
export function GoogleButton({
  action,
  next,
}: {
  action: (fd: FormData) => Promise<void>;
  next: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="next" value={next} />
      <GooglePending />
    </form>
  );
}

/**
 * Código de verificación en casillas. Acepta pegar el código completo y escribe en un campo oculto
 * `token`, que es el que viaja con el formulario.
 */
/** Largo del código: debe coincidir con «Email OTP Length» en Supabase (Authentication → Email). */
/** Dígitos del código que envía Supabase (Authentication → Email OTP Length). */
export const OTP_LENGTH = Number(process.env.NEXT_PUBLIC_OTP_LENGTH) || 8;

export function OtpInput({
  length = OTP_LENGTH,
  errors,
  autoSubmit = false,
}: {
  length?: number;
  errors?: string[];
  autoSubmit?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const hidden = useRef<HTMLInputElement>(null);
  const value = digits.join("");

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (autoSubmit && value.length === length)
      hidden.current?.form?.requestSubmit();
  }, [autoSubmit, length, value]);

  const fill = (from: number, text: string) => {
    const clean = text.replace(/\D/g, "").slice(0, length - from);
    if (!clean) return;
    setDigits((d) => {
      const next = [...d];
      [...clean].forEach((c, i) => (next[from + i] = c));
      return next;
    });
    refs.current[Math.min(from + clean.length, length - 1)]?.focus();
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      setDigits((d) => d.map((v, j) => (j === i - 1 ? "" : v)));
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < length - 1)
      refs.current[i + 1]?.focus();
  };

  const onPaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    fill(i, e.clipboardData.getData("text"));
  };

  const invalid = !!errors?.length;
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-3 text-sm font-bold">Código de verificación</legend>
      <input ref={hidden} type="hidden" name="token" value={value} />
      <div
        className="grid gap-2 sm:gap-3"
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
      >
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "");
              if (v.length > 1) return fill(i, v); // autocompletado del sistema o teclado que pega todo
              setDigits((all) => all.map((x, j) => (j === i ? v : x)));
              if (v && i < length - 1) refs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => onKey(i, e)}
            onPaste={(e) => onPaste(i, e)}
            onFocus={(e) => e.target.select()}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={length}
            aria-label={`Dígito ${i + 1} de ${length}`}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "otp-error" : undefined}
            className="aspect-[4/5] w-full rounded-2xl border border-line-strong bg-ink-soft text-center text-[clamp(1.4rem,6vw,1.9rem)] font-black tabular-nums transition-[border-color,box-shadow] focus:border-brand focus:shadow-[0_0_0_4px_rgb(255_90_0/0.16)] focus:outline-none aria-[invalid=true]:border-danger"
          />
        ))}
      </div>
      {invalid && (
        <p id="otp-error" className="text-sm text-danger">
          {errors![0]}
        </p>
      )}
    </fieldset>
  );
}

/** «Reenviar código» con espera de 60 s para no chocar con el límite de envíos. */
export function ResendCode({
  onResend,
}: {
  onResend: () => Promise<{ ok: boolean; message: string }>;
}) {
  const [wait, setWait] = useState(60);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  return (
    <p className="text-center text-sm text-muted" aria-live="polite">
      {note && <span className="mb-1 block text-paper">{note}</span>}
      ¿No te llegó? Revisa spam o{" "}
      {wait > 0 ? (
        <span className="tabular-nums">pide otro en {wait} s</span>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await onResend();
              setNote(r.message);
              setWait(60);
            })
          }
          className="font-bold text-paper underline-offset-2 hover:text-brand hover:underline disabled:opacity-60"
        >
          {pending ? "enviando…" : "reenvíalo"}
        </button>
      )}
    </p>
  );
}

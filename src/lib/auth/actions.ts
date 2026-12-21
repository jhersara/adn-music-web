"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { homeFor } from "@/lib/home";
import {
  THROTTLE_MESSAGE,
  THROTTLE_MESSAGE_HOUR,
  isThrottled,
  recordAttempt,
} from "./throttle";

export type FormState = {
  status: "idle" | "error" | "check-email" | "verify" | "sent" | "ok";
  message?: string;
  fields?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

const text = (min: number, max: number, msg: string) =>
  z.string().trim().min(min, msg).max(max, "Es demasiado largo.");
const password = z
  .string()
  .min(8, "Usa al menos 8 caracteres.")
  .max(72, "Usa máximo 72 caracteres.")
  .regex(/[A-Za-z]/, "Incluye al menos una letra.")
  .regex(/[0-9]/, "Incluye al menos un número.");

const signUpSchema = z
  .object({
    name: text(2, 120, "Escribe tu nombre completo."),
    email: z.email("Escribe un correo válido.").max(254),
    phone: z
      .string()
      .trim()
      .regex(
        /^\+?[0-9 ]{7,18}$/,
        "Escribe un celular válido, por ejemplo 300 123 4567.",
      ),
    city: text(2, 80, "Escribe tu ciudad."),
    country: text(2, 80, "Elige tu país."),
    password,
    confirm: z.string(),
    terms: z.literal("on", {
      error: "Debes aceptar los términos y el tratamiento de datos.",
    }),
  })
  .refine((d) => d.password === d.confirm, {
    path: ["confirm"],
    message: "Las contraseñas no coinciden.",
  });

const entries = (fd: FormData) =>
  Object.fromEntries(
    [...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]),
  );
/** Devuelve lo escrito para no borrar el formulario, nunca las contraseñas. */
const keep = (raw: Record<string, string>) => {
  const { password: _p, confirm: _c, ...rest } = raw;
  void _p;
  void _c;
  return rest;
};

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const raw = entries(fd);
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      fields: z.flattenError(parsed.error).fieldErrors,
      values: keep(raw),
    };
  }
  const { name, email, phone, city, country, password: pwd } = parsed.data;
  const next = safeNext(raw.next);

  const supabase = await createClient();
  // Cada registro cuenta: así nadie agota el cupo de correos ni recorre correos a ver cuáles existen.
  if (await recordAttempt(supabase, "signup", email)) {
    return {
      status: "error",
      message: THROTTLE_MESSAGE_HOUR,
      values: keep(raw),
    };
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password: pwd,
    options: {
      data: { name, phone, city, country },
      emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    const message =
      error.code === "weak_password"
        ? "Esa contraseña es muy fácil de adivinar. Prueba con otra."
        : error.code === "over_email_send_rate_limit" || error.status === 429
          ? "Hicimos demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo."
          : "No pudimos crear tu cuenta. Revisa los datos e inténtalo de nuevo.";
    return { status: "error", message, values: keep(raw) };
  }

  // Correo ya registrado y activo: Supabase no crea nada ni envía código (devuelve un usuario sin
  // identidades). En vez de pedir un código que nunca llegará, avisamos y ofrecemos entrar o recuperar.
  if (data.user && !data.session && (data.user.identities?.length ?? 0) === 0) {
    return {
      status: "error",
      message:
        "No pudimos crear la cuenta con estos datos. Si ya tienes una cuenta con este correo, inicia sesión o recupera tu contraseña.",
      values: { ...keep(raw), account: "exists" },
    };
  }

  // Cuenta el registro para el embudo de la analítica (sin datos personales).
  await supabase
    .rpc("track_analytics_event", {
      p_event_name: "register_completed",
      p_page_path: "/registro",
      p_session_id: crypto.randomUUID(),
      p_metadata: {},
    })
    .then(({ error: e }) => e && console.warn("[analytics]", e.message));

  if (data.session) redirect(next);
  return { status: "verify", message: email, values: { next } };
}

const signInSchema = z.object({
  email: z.email("Escribe un correo válido.").max(254),
  password: z.string().min(1, "Escribe tu contraseña.").max(72),
});

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const raw = entries(fd);
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      fields: z.flattenError(parsed.error).fieldErrors,
      values: keep(raw),
    };
  }
  const supabase = await createClient();
  if (await isThrottled(supabase, "signin", parsed.data.email)) {
    return { status: "error", message: THROTTLE_MESSAGE, values: keep(raw) };
  }
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error?.code === "email_not_confirmed") {
    // Le mandamos un código nuevo y le pedimos que lo escriba aquí mismo.
    await supabase.auth.resend({ type: "signup", email: parsed.data.email });
    return {
      status: "verify",
      message: parsed.data.email,
      values: { next: raw.next ?? "" },
    };
  }
  if (error) {
    if (error.status === 429)
      return { status: "error", message: THROTTLE_MESSAGE, values: keep(raw) };
    // Contraseña equivocada: suma un intento fallido. Mismo mensaje exista o no el correo.
    const blocked = await recordAttempt(supabase, "signin", parsed.data.email);
    return {
      status: "error",
      message: blocked
        ? THROTTLE_MESSAGE
        : "El correo o la contraseña no coinciden.",
      values: keep(raw),
    };
  }
  let destination = safeNext(raw.next);
  // Sin un destino pedido, cada rol entra directo a su panel (estudiante, maestro o administrador).
  if (destination === "/panel" && data.user) {
    const { data: me } = await supabase
      .from("profiles")
      .select("role,is_active")
      .eq("id", data.user.id)
      .maybeSingle();
    destination = homeFor(me?.role, me?.is_active ?? true);
  }
  redirect(destination);
}

/**
 * Destino del enlace de «Olvidé mi contraseña». La plantilla del correo reconoce esta dirección exacta
 * y arma un enlace directo a /restablecer con el token; si no la reconoce (otro sitio que comparte el
 * proyecto), usa el enlace estándar de Supabase y /restablecer lo reenvía a /auth/callback.
 */
const RESET_URL = `${SITE_URL.replace(/\/$/, "")}/restablecer`;

export async function requestPasswordReset(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const raw = entries(fd);
  const parsed = z
    .object({ email: z.email("Escribe un correo válido.").max(254) })
    .safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      fields: z.flattenError(parsed.error).fieldErrors,
      values: keep(raw),
    };
  }
  const supabase = await createClient();
  if (await recordAttempt(supabase, "email", parsed.data.email)) {
    return { status: "error", message: THROTTLE_MESSAGE, values: keep(raw) };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: RESET_URL,
    },
  );
  if (error?.status === 429) {
    return {
      status: "error",
      message:
        "Ya te enviamos un correo hace poco. Espera un minuto y vuelve a intentarlo.",
      values: keep(raw),
    };
  }
  // Misma respuesta exista o no la cuenta, para no revelar qué correos están registrados.
  return { status: "sent", message: parsed.data.email };
}

export async function updatePassword(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const raw = entries(fd);
  const parsed = z
    .object({ password, confirm: z.string() })
    .refine((d) => d.password === d.confirm, {
      path: ["confirm"],
      message: "Las contraseñas no coinciden.",
    })
    .safeParse(raw);
  if (!parsed.success)
    return {
      status: "error",
      fields: z.flattenError(parsed.error).fieldErrors,
    };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub)
    return {
      status: "error",
      message: "Tu enlace venció. Pide uno nuevo desde «Olvidé mi contraseña».",
    };
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    return {
      status: "error",
      message:
        error.code === "same_password"
          ? "La nueva contraseña debe ser distinta de la anterior."
          : "No pudimos cambiar tu contraseña. Inténtalo de nuevo.",
    };
  }
  redirect("/panel");
}

/* ── Códigos del correo ───────────────────────────────────────────────────────────────────
   El correo trae un código que la persona escribe en la misma pestaña. A diferencia del enlace,
   no depende del navegador en que se abra el correo ni se "gasta" si la app de correo lo visita antes. */

const OTP = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .pipe(
    z
      .string()
      .regex(
        /^\d{6,10}$/,
        "Escribe el código completo que te llegó al correo.",
      ),
  );

const otpError = (code?: string) =>
  code === "otp_expired"
    ? "Ese código ya venció o no es correcto. Pide uno nuevo."
    : code === "over_request_rate_limit" ||
        code === "over_email_send_rate_limit"
      ? "Demasiados intentos. Espera unos minutos y vuelve a intentarlo."
      : "El código no es correcto. Revísalo e inténtalo de nuevo.";

/** Después de entrar, cada rol va a su panel (o a donde iba, si venía de una página concreta). */
async function landing(
  supabase: Awaited<ReturnType<typeof createClient>>,
  next: string,
  userId?: string,
) {
  if (next !== "/panel" || !userId) return next;
  const { data: me } = await supabase
    .from("profiles")
    .select("role,is_active")
    .eq("id", userId)
    .maybeSingle();
  return homeFor(me?.role, me?.is_active ?? true);
}

export async function verifySignupCode(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const raw = entries(fd);
  const parsed = z
    .object({ email: z.email().max(254), token: OTP })
    .safeParse(raw);
  if (!parsed.success)
    return {
      status: "verify",
      message: raw.email,
      fields: z.flattenError(parsed.error).fieldErrors,
      values: { next: raw.next ?? "" },
    };

  const supabase = await createClient();
  const retry = (msg: string) => ({
    status: "verify" as const,
    message: raw.email,
    fields: { token: [msg] },
    values: { next: raw.next ?? "" },
  });
  if (await isThrottled(supabase, "verify", parsed.data.email))
    return retry(THROTTLE_MESSAGE);
  const { data, error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.token,
    type: "email",
  });
  if (error) {
    const blocked = await recordAttempt(supabase, "verify", parsed.data.email);
    return retry(blocked ? THROTTLE_MESSAGE : otpError(error.code));
  }
  redirect(await landing(supabase, safeNext(raw.next), data.user?.id));
}

/** Reenvía el código (registro) o el enlace (recuperación). Responde igual exista o no la cuenta. */
export async function resendCode(
  kind: "signup" | "recovery",
  email: string,
): Promise<{ ok: boolean; message: string }> {
  const parsed = z.email().max(254).safeParse(email);
  if (!parsed.success) return { ok: false, message: "Correo no válido." };
  const supabase = await createClient();
  if (await recordAttempt(supabase, "email", parsed.data))
    return { ok: false, message: THROTTLE_MESSAGE };
  const { error } =
    kind === "signup"
      ? await supabase.auth.resend({ type: "signup", email: parsed.data })
      : await supabase.auth.resetPasswordForEmail(parsed.data, {
          redirectTo: RESET_URL,
        });
  if (error?.status === 429)
    return {
      ok: false,
      message: "Espera un minuto antes de pedir otro correo.",
    };
  return {
    ok: true,
    message:
      kind === "signup"
        ? "Te enviamos un código nuevo."
        : "Te enviamos un enlace nuevo.",
  };
}

/**
 * Contraseña nueva desde el enlace del correo. El token se valida recién al enviar el formulario,
 * así que abrir el enlace dos veces (algunas apps de correo lo hacen) no lo gasta.
 */
export async function resetWithLink(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const raw = entries(fd);
  const parsed = z
    .object({
      token_hash: z.string().min(10).max(200),
      password,
      confirm: z.string(),
    })
    .refine((d) => d.password === d.confirm, {
      path: ["confirm"],
      message: "Las contraseñas no coinciden.",
    })
    .safeParse(raw);
  if (!parsed.success) {
    const fields = z.flattenError(parsed.error).fieldErrors;
    if (fields.token_hash) return { status: "error", message: "expired" };
    return { status: "error", fields };
  }

  const supabase = await createClient();
  let userId: string | undefined;
  // Si un intento anterior ya validó el enlace (y falló después, por ejemplo por repetir la contraseña),
  // el enlace está gastado pero la sesión ya existe: seguimos con ella en vez de decir que venció.
  if (raw.verified === "1") {
    const { data } = await supabase.auth.getClaims();
    userId = data?.claims?.sub;
  }
  if (!userId) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: parsed.data.token_hash,
      type: "recovery",
    });
    if (error) return { status: "error", message: "expired" };
    userId = data.user?.id;
  }

  const { error: upd } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (upd) {
    return {
      status: "error",
      values: { verified: "1" },
      fields: {
        password: [
          upd.code === "same_password"
            ? "Esa es tu contraseña actual. Elige una distinta."
            : "No pudimos guardar la contraseña. Inténtalo de nuevo.",
        ],
      },
    };
  }
  redirect(await landing(supabase, "/panel", userId));
}

/* ── Google ─────────────────────────────────────────────────────────────────────────────── */

export async function signInWithGoogle(fd: FormData) {
  const next = safeNext(fd.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

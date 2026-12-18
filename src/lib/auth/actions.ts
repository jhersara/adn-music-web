"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { homeFor } from "@/lib/home";

export type FormState = {
  status: "idle" | "error" | "check-email" | "sent" | "ok";
  message?: string;
  fields?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

const text = (min: number, max: number, msg: string) => z.string().trim().min(min, msg).max(max, "Es demasiado largo.");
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
      .regex(/^\+?[0-9 ]{7,18}$/, "Escribe un celular válido, por ejemplo 300 123 4567."),
    city: text(2, 80, "Escribe tu ciudad."),
    country: text(2, 80, "Elige tu país."),
    password,
    confirm: z.string(),
    terms: z.literal("on", { error: "Debes aceptar los términos y el tratamiento de datos." }),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Las contraseñas no coinciden." });

const entries = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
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
    return { status: "error", fields: z.flattenError(parsed.error).fieldErrors, values: keep(raw) };
  }
  const { name, email, phone, city, country, password: pwd } = parsed.data;
  const next = safeNext(raw.next);

  const supabase = await createClient();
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

  // Cuenta el registro para el embudo de la analítica (sin datos personales).
  await supabase
    .rpc("track_analytics_event", { p_event_name: "register_completed", p_page_path: "/registro", p_session_id: crypto.randomUUID(), p_metadata: {} })
    .then(({ error: e }) => e && console.warn("[analytics]", e.message));

  if (data.session) redirect(next);
  return { status: "check-email", message: email };
}

const signInSchema = z.object({
  email: z.email("Escribe un correo válido.").max(254),
  password: z.string().min(1, "Escribe tu contraseña.").max(72),
});

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const raw = entries(fd);
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fields: z.flattenError(parsed.error).fieldErrors, values: keep(raw) };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.code === "email_not_confirmed"
        ? "Aún no confirmas tu correo. Busca el mensaje que te enviamos y abre el enlace."
        : error.status === 429
          ? "Demasiados intentos. Espera unos minutos y vuelve a intentarlo."
          : "El correo o la contraseña no coinciden.";
    return { status: "error", message, values: keep(raw) };
  }
  let destination = safeNext(raw.next);
  // Sin un destino pedido, cada rol entra directo a su panel (estudiante, maestro o administrador).
  if (destination === "/panel" && data.user) {
    const { data: me } = await supabase.from("profiles").select("role,is_active").eq("id", data.user.id).maybeSingle();
    destination = homeFor(me?.role, me?.is_active ?? true);
  }
  redirect(destination);
}

export async function requestPasswordReset(_: FormState, fd: FormData): Promise<FormState> {
  const raw = entries(fd);
  const parsed = z.object({ email: z.email("Escribe un correo válido.").max(254) }).safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fields: z.flattenError(parsed.error).fieldErrors, values: keep(raw) };
  }
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent("/cuenta/nueva-clave")}`,
  });
  // Misma respuesta exista o no la cuenta, para no revelar qué correos están registrados.
  return { status: "sent", message: parsed.data.email };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const raw = entries(fd);
  const parsed = z
    .object({ password, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Las contraseñas no coinciden." })
    .safeParse(raw);
  if (!parsed.success) return { status: "error", fields: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { status: "error", message: "Tu enlace venció. Pide uno nuevo desde «Olvidé mi contraseña»." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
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

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

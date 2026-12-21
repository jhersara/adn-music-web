import "server-only";

import { createHash, createHmac } from "node:crypto";
import { headers } from "next/headers";
import type { createClient } from "@/lib/supabase/server";

/**
 * Límite de intentos por visitante y por correo (función `auth_throttle` de la base).
 *
 * Supabase Auth recibe todas las llamadas desde el servidor del sitio, así que no distingue a un
 * visitante de otro: este contador frena a quien prueba contraseñas o códigos sin parar a través del
 * sitio. La respuesta al frenar es la misma exista o no la cuenta, para no revelar qué correos están
 * registrados. Si la base no responde, el intento sigue (Supabase conserva sus propios límites).
 */

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type ThrottleAction = "signin" | "verify" | "signup" | "email" | "guest";

type Rule = { window: number; ip: number; ipEmail: number; email: number };

/** Ventana en segundos y cuántos intentos caben en ella por IP, por IP + correo y por correo. */
const RULES: Record<ThrottleAction, Rule> = {
  // Contraseñas y códigos: cuentan solo los intentos fallidos.
  signin: { window: 15 * 60, ip: 20, ipEmail: 5, email: 10 },
  verify: { window: 15 * 60, ip: 20, ipEmail: 5, email: 10 },
  // Registro y correos enviados: cuentan todos, para no agotar el cupo de correos del proyecto.
  signup: { window: 60 * 60, ip: 5, ipEmail: 3, email: 3 },
  email: { window: 15 * 60, ip: 6, ipEmail: 3, email: 3 },
  // Entradas con enlace de invitado (en vez de correo se usa la huella del enlace).
  guest: { window: 15 * 60, ip: 30, ipEmail: 20, email: 300 },
};

export const THROTTLE_MESSAGE =
  "Hiciste demasiados intentos seguidos. Espera 15 minutos y vuelve a intentarlo.";
export const THROTTLE_MESSAGE_HOUR =
  "Hiciste demasiados intentos seguidos. Espera una hora y vuelve a intentarlo.";

const SECRET = process.env.AUTH_THROTTLE_SECRET;
if (!SECRET && process.env.VERCEL_ENV === "production") {
  console.warn(
    "[auth-throttle] Falta AUTH_THROTTLE_SECRET: los contadores usan un hash sin clave.",
  );
}

const digest = (value: string) =>
  SECRET
    ? createHmac("sha256", SECRET).update(value).digest("hex")
    : createHash("sha256").update(value).digest("hex");

/** IP del visitante según Vercel (que reemplaza lo que mande el navegador en estas cabeceras). */
async function clientIp() {
  const h = await headers();
  return (
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

async function buckets(action: ThrottleAction, email: string) {
  const ip = await clientIp();
  const mail = email.trim().toLowerCase();
  const r = RULES[action];
  return {
    window: r.window,
    keys: [
      digest(`${action}|ip|${ip}`),
      digest(`${action}|ip-email|${ip}|${mail}`),
      digest(`${action}|email|${mail}`),
    ],
    limits: [r.ip, r.ipEmail, r.email],
  };
}

async function call(
  supabase: Supabase,
  action: ThrottleAction,
  email: string,
  hit: boolean,
) {
  const b = await buckets(action, email);
  const { data, error } = await supabase.rpc("auth_throttle", {
    p_buckets: b.keys,
    p_limits: b.limits,
    p_window_seconds: b.window,
    p_hit: hit,
  });
  if (error) {
    console.warn("[auth-throttle]", error.message);
    return false;
  }
  return data === true;
}

/** ¿Ya se pasó del límite? (no suma un intento). */
export const isThrottled = (
  supabase: Supabase,
  action: ThrottleAction,
  email: string,
) => call(supabase, action, email, false);

/** Suma un intento. Devuelve true si con este se pasó del límite. */
export const recordAttempt = (
  supabase: Supabase,
  action: ThrottleAction,
  email: string,
) => call(supabase, action, email, true);

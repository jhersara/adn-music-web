import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import type { ActionState } from "./shared";

/** Códigos cuyos mensajes escribimos nosotros en las funciones de la base (en español, sin datos internos). */
const OWN_MESSAGES = new Set(["22023", "42501", "P0001", "P0002", "23514", "23503", "28000", "55000"]);

export function dbError(error: PostgrestError | null, fallback = "No se pudo guardar. Inténtalo de nuevo."): ActionState {
  if (!error) return { status: "error", message: fallback, at: Date.now() };
  if (error.code === "23505") {
    return { status: "error", message: "Ya existe un registro con ese valor (revisa la URL o el código).", at: Date.now() };
  }
  if (error.code === "23514" && /check constraint/i.test(error.message)) {
    return { status: "error", message: "Algún valor no es válido. Revisa los campos.", at: Date.now() };
  }
  if (error.code === "42501" && /row-level security/i.test(error.message)) {
    return { status: "error", message: "Tu cuenta no tiene permiso para hacer este cambio.", at: Date.now() };
  }
  if (error.code && OWN_MESSAGES.has(error.code)) return { status: "error", message: error.message, at: Date.now() };
  console.error("[admin] error de base de datos", error.code, error.message);
  return { status: "error", message: fallback, at: Date.now() };
}

export const ok = (message: string): ActionState => ({ status: "ok", message, at: Date.now() });
export const denied = (): ActionState => ({
  status: "error",
  message: "Tu sesión expiró o no tiene permisos de administrador.",
  at: Date.now(),
});
export const invalid = (fields: Record<string, string[] | undefined>): ActionState => ({
  status: "error",
  message: "Revisa los campos marcados.",
  fields,
  at: Date.now(),
});

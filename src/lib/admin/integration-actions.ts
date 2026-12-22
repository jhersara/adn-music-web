"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { adminOrNull } from "./guard";
import { dbError, denied, ok } from "./errors";
import type { ActionState } from "./shared";

const PROVIDERS = ["stripe", "wompi", "email", "whatsapp", "storage", "video"] as const;

/**
 * Guarda las credenciales de un proveedor. Los valores van directo a Supabase Vault (cifrados);
 * aquí no se registran ni se devuelven. Un campo vacío conserva el valor guardado.
 */
export async function saveIntegration(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const provider = z.enum(PROVIDERS).safeParse(fd.get("provider"));
  if (!provider.success) return denied();
  const fields = String(fd.get("fields") ?? "").split(",").filter(Boolean);
  const incoming: Record<string, string> = {};
  for (const key of fields) {
    const value = String(fd.get(`f_${key}`) ?? "").trim();
    if (value.length > 4096) return { status: "error", message: "Un valor es demasiado largo.", at: Date.now() };
    if (value) incoming[key] = value;
  }
  const { error } = await admin.supabase.rpc("save_admin_integration", {
    p_provider: provider.data,
    p_incoming: incoming,
    p_is_enabled: fd.get("enabled") === "on",
  });
  if (error) return dbError(error);
  refresh();
  return ok("Credenciales guardadas de forma cifrada.");
}

export async function toggleIntegration(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const provider = z.enum(PROVIDERS).safeParse(fd.get("provider"));
  if (!provider.success) return denied();
  const enabled = fd.get("enabled") === "true";
  const { error } = await admin.supabase.rpc("toggle_admin_integration", { p_provider: provider.data, p_is_enabled: enabled });
  if (error) return dbError(error);
  refresh();
  return ok(enabled ? "Integración activada." : "Integración desactivada.");
}

/** Comprueba las credenciales guardadas con el proveedor. En correo envía un mensaje de prueba al destinatario configurado. */
export async function testIntegration(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const provider = z.enum(PROVIDERS).safeParse(fd.get("provider"));
  const { data } = await admin.supabase.auth.getSession();
  if (!provider.success || !data.session) return denied();
  let result: { status?: string; message?: string; error?: string } = {};
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/integration-test`, {
      method: "POST",
      headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ provider: provider.data }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    result = await res.json();
  } catch {
    return { status: "error", message: "La prueba no respondió. Intenta de nuevo.", at: Date.now() };
  }
  refresh();
  if (result.status === "success") return ok(result.message ?? "Conexión correcta.");
  return { status: "error", message: result.message ?? result.error ?? "No se pudo probar la integración.", at: Date.now() };
}

"use server";

import { refresh } from "next/cache";
import { z } from "zod";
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

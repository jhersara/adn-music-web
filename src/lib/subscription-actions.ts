"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { SITE_URL, SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { dbError, ok } from "@/lib/admin/errors";
import type { ActionState } from "@/lib/admin/shared";
import type { PayMethod, PayResult, PaySetup } from "@/lib/subscriptions";

const GENERIC = "No pudimos completar la operación. Intenta de nuevo en un momento.";

/** Llama a la función segura de Supabase que habla con Wompi, con la sesión de quien está en la página. */
async function call<T>(body: Record<string, unknown>): Promise<T | { error: string }> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const { data } = claims?.claims?.sub ? await supabase.auth.getSession() : { data: { session: null } };
  const token = data.session?.access_token;
  if (!token) return { error: "Tu sesión terminó. Vuelve a iniciar sesión." };
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/subscriptions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json",
        // La función solo acepta pagos desde los dominios autorizados en Ajustes.
        Origin: new URL(SITE_URL).origin,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(50_000),
    });
    const payload = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (!res.ok || !payload || payload.error) return { error: payload?.error ?? GENERIC };
    return payload;
  } catch {
    return { error: "La pasarela de pagos no respondió. Si ves un cobro en tu banco, espera unos minutos: se confirma solo." };
  }
}

const token = z.string().trim().min(1).max(4000);
const method = z.object({ type: z.enum(["CARD", "NEQUI"]), token: token.max(300), terms: token, personal: token }).nullable();

const checkResult = (r: PayResult): PayResult =>
  "status" in r && r.status === "redirect" && !r.url?.startsWith("https://checkout.wompi.co/") ? { error: "No recibimos un enlace de pago válido." } : r;

/** Llave pública de Wompi y los dos contratos que la persona debe aceptar para guardar un medio de pago. */
export async function getPaySetup(): Promise<PaySetup | { error: string }> {
  return call<PaySetup>({ action: "config" });
}

export async function startNequi(phone: string): Promise<{ token: string; status: string } | { error: string }> {
  return call({ action: "nequi_start", phone: String(phone).slice(0, 20) });
}

export async function checkNequi(nequiToken: string): Promise<{ status: string } | { error: string }> {
  return call({ action: "nequi_status", token: String(nequiToken).slice(0, 300) });
}

export async function subscribe(input: { courseId: string; modality: string; code?: string; accepted: boolean; method: PayMethod | null }): Promise<PayResult> {
  const parsed = z
    .object({ courseId: z.uuid(), modality: z.enum(["private", "group"]), code: z.string().trim().max(40).optional(), accepted: z.literal(true), method })
    .safeParse(input);
  if (!parsed.success) return { error: "Revisa los datos y acepta las condiciones para continuar." };
  return checkResult(await call({ action: "subscribe", ...parsed.data }));
}

export async function paySubscription(subscriptionId: string, channel: "saved" | "checkout"): Promise<PayResult> {
  if (!z.uuid().safeParse(subscriptionId).success) return { error: GENERIC };
  const result = checkResult(await call({ action: "pay", subscriptionId, channel: channel === "saved" ? "saved" : "checkout" }));
  if ("status" in result && result.status !== "redirect") refresh();
  return result;
}

export async function changeMethod(subscriptionId: string, accepted: boolean, next: PayMethod | null): Promise<PayResult> {
  const parsed = method.safeParse(next);
  if (!z.uuid().safeParse(subscriptionId).success || !parsed.success) return { error: GENERIC };
  const result = await call<Exclude<PayResult, { error: string }>>({ action: "change_method", subscriptionId, accepted: accepted === true, method: parsed.data });
  if ("status" in result) refresh();
  return result;
}

export async function cancelSubscription(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return dbError(null);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_subscription", { p_id: id.data });
  if (error) return dbError(error, "No se pudo cancelar. Inténtalo de nuevo.");
  refresh();
  return ok("Suscripción cancelada. No se harán más cobros.");
}

export async function resumeSubscription(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return dbError(null);
  const supabase = await createClient();
  const { error } = await supabase.rpc("resume_subscription", { p_id: id.data });
  if (error) return dbError(error, "No se pudo reanudar. Inténtalo de nuevo.");
  refresh();
  return ok("Tu suscripción sigue activa.");
}

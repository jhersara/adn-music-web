"use server";

import { redirect } from "next/navigation";
import { enrollHref } from "@/lib/enroll";
import { z } from "zod";
import { SITE_URL, SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type CheckoutState = { error?: string; at?: number } | null;

const input = z.object({
  courseId: z.uuid(),
  slug: z.string().regex(/^[a-z0-9-]{1,120}$/),
  discountCode: z.string().trim().max(40).optional().default(""),
});

const fail = (error: string): CheckoutState => ({ error, at: Date.now() });

/**
 * Inicia el pago de un curso.
 * - Gratis: inscribe de una vez.
 * - Con precio: la función de Supabase `payments-checkout` (la misma del sitio anterior) calcula el precio
 *   con el descuento, crea la factura pendiente y devuelve el enlace firmado de Wompi.
 * La inscripción se activa solo cuando Wompi confirma el pago al webhook; nunca desde aquí.
 */
export async function startCheckout(_: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const parsed = input.safeParse({
    courseId: fd.get("courseId"),
    slug: fd.get("slug"),
    discountCode: fd.get("discountCode") ?? "",
  });
  if (!parsed.success) return fail("No pudimos identificar el curso. Recarga la página.");
  const { courseId, slug, discountCode } = parsed.data;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect(`/login?next=${encodeURIComponent(`/cursos/${slug}`)}`);

  const { data: course } = await supabase.from("courses").select("price").eq("id", courseId).eq("status", "active").maybeSingle();
  if (!course) return fail("Este curso ya no está disponible.");

  if (Number(course.price) <= 0) {
    const { error } = await supabase.rpc("enroll_in_free_course", { p_course_id: courseId });
    if (error) return fail(error.message);
    redirect("/panel?inscrito=1");
  }

  const { data: session } = await supabase.auth.getSession();
  const token = session.session?.access_token;
  if (!token) redirect(`/login?next=${encodeURIComponent(`/cursos/${slug}`)}`);

  let payload: { url?: string; free?: boolean; error?: string } = {};
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/payments-checkout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json",
        // La base solo acepta pagos iniciados desde los dominios autorizados en Ajustes.
        Origin: new URL(SITE_URL).origin,
      },
      body: JSON.stringify({ courseId, discountCode }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    payload = await res.json().catch(() => ({}));
    if (!res.ok && !payload.error) payload.error = "No pudimos iniciar el pago. Intenta de nuevo en un momento.";
  } catch {
    return fail("La pasarela de pagos no respondió. Intenta de nuevo en un momento.");
  }

  if (payload.error) return fail(friendly(payload.error));
  if (payload.free) redirect("/panel?inscrito=1");
  if (!payload.url || !payload.url.startsWith("https://checkout.wompi.co/")) return fail("No recibimos un enlace de pago válido.");
  redirect(payload.url);
}

function friendly(message: string) {
  if (/origen de la página/i.test(message)) return "Los pagos todavía no están habilitados en esta dirección del sitio.";
  if (/proveedor de pago(s)? .*desactivado|no hay un proveedor/i.test(message)) return "Los pagos en línea todavía no están activos. Escríbenos y te ayudamos a inscribirte.";
  return message;
}

const freeInput = z.object({
  courseId: z.uuid(),
  slug: z.string().regex(/^[a-z0-9-]{1,120}$/),
  modality: z.enum(["recorded", "private", "group"]),
  code: z.string().trim().max(40).optional().default(""),
});

/**
 * Inscripción gratis en una modalidad concreta: la base revisa que valga 0 o que el cupón cubra todo.
 * En clases 1 a 1 y grupales el cupón cubre solo el primer mes y crea la suscripción.
 */
export async function enrollFreeModality(_: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const parsed = freeInput.safeParse({ courseId: fd.get("courseId"), slug: fd.get("slug"), modality: fd.get("modality"), code: fd.get("code") ?? "" });
  if (!parsed.success) return fail("No pudimos identificar el curso. Recarga la página.");
  const { courseId, slug, modality, code } = parsed.data;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect(`/login?next=${encodeURIComponent(enrollHref(slug, modality))}`);
  const { data, error } = await supabase.rpc("enroll_free_modality", { p_course_id: courseId, p_modality: modality, p_code: code || null });
  if (error) return fail(error.message);
  // Sin inscripción todavía: el grupo no ha abierto y solo se apartó el cupo.
  if (!(data as { id?: string | null } | null)?.id) redirect("/panel/suscripcion?listo=waiting");
  redirect(code && modality !== "recorded" ? "/panel/suscripcion?listo=gratis" : "/panel?inscrito=1");
}

export type CouponState =
  | { ok: true; code: string; original: number; discount: number; final: number; at: number }
  | { ok: false; error: string; login?: boolean; at: number }
  | null;

/** Revisa un cupón en una modalidad del curso y devuelve cuánto queda por pagar. No gasta el cupón. */
export async function applyCoupon(_: CouponState, fd: FormData): Promise<CouponState> {
  const parsed = freeInput.safeParse({ courseId: fd.get("courseId"), slug: fd.get("slug"), modality: fd.get("modality"), code: fd.get("code") ?? "" });
  if (!parsed.success) return { ok: false, error: "No pudimos identificar el curso. Recarga la página.", at: Date.now() };
  const { courseId, modality, code } = parsed.data;
  if (!code) return { ok: false, error: "Escribe el código del cupón.", at: Date.now() };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: "Inicia sesión para usar tu cupón.", login: true, at: Date.now() };
  const { data, error } = await supabase.rpc("quote_coupon", { p_course_id: courseId, p_modality: modality, p_code: code });
  if (error || !data) return { ok: false, error: error?.message ?? "No pudimos revisar el cupón.", at: Date.now() };
  const q = data as { code: string; original: number; discount: number; final: number };
  return { ok: true, code: q.code, original: Number(q.original), discount: Number(q.discount), final: Number(q.final), at: Date.now() };
}

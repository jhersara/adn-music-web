"use server";

import { redirect } from "next/navigation";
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

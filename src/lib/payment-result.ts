import "server-only";
import { SITE_URL, SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type PaymentResult = { status: string; amountInCents?: number; currency?: string; subscription?: boolean };

/**
 * Estado de un pago propio al volver de Wompi. Wompi solo lo entrega con la llave privada,
 * así que lo consulta la función segura. Solo informa: el acceso lo activa la confirmación de Wompi.
 */
export async function getPaymentResult(transactionId: string): Promise<PaymentResult | null> {
  if (!/^[0-9a-z-]{6,80}$/i.test(transactionId)) return null;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/subscriptions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json",
        Origin: new URL(SITE_URL).origin,
      },
      body: JSON.stringify({ action: "result", transactionId }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? ((await res.json()) as PaymentResult) : null;
  } catch {
    return null;
  }
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { money, requireUser, shortDate as day } from "@/lib/panel";
import { longDay } from "@/lib/subscriptions";
import { ContactWays } from "@/components/legal/contact-ways";

export const metadata: Metadata = { title: "Mis pagos", robots: { index: false } };

type Invoice = {
  id: string;
  amount: number;
  subtotal_amount: number | null;
  discount_amount: number | null;
  currency: string;
  status: string;
  purchase_type: string;
  payment_provider: string | null;
  provider_transaction_id: string | null;
  created_at: string;
  period_start: string | null;
  period_end: string | null;
  course: { title: string } | null;
};

const STATUS: Record<string, [string, string]> = {
  paid: ["Pagado", "border-success/40 bg-success/10 text-success"],
  pending: ["Pendiente", "border-brand/40 bg-brand-soft text-brand"],
  failed: ["No se completó", "border-line text-muted"],
  refunded: ["Reembolsado", "border-line text-muted"],
  cancelled: ["Cancelado", "border-line text-muted"],
};

async function Payments() {
  const { supabase, userId } = await requireUser("/panel/pagos");
  const { data } = await supabase
    .from("invoices")
    .select("id,amount,subtotal_amount,discount_amount,currency,status,purchase_type,payment_provider,provider_transaction_id,created_at,period_start,period_end,course:courses(title)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200)
    .returns<Invoice[]>();
  const list = data ?? [];

  if (!list.length) {
    return (
      <p className="max-w-2xl rounded-2xl border border-dashed border-line-strong p-8 text-muted">
        Todavía no tienes pagos registrados. Cuando compres un curso o una clase, aquí verás el recibo de cada pago.
      </p>
    );
  }

  return (
    <>
      <ul className="grid max-w-3xl gap-3">
        {list.map((i) => {
          const [label, tone] = STATUS[i.status] ?? [i.status, "border-line text-muted"];
          return (
            <li key={i.id} className="rounded-2xl border border-line bg-ink-soft p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold">{i.course?.title ?? (i.purchase_type === "custom_class" ? "Clase personalizada" : "Compra")}</p>
                  <p className="mt-1 text-sm text-muted">
                    {day(i.created_at)}
                    {i.period_start && i.period_end && ` · Mes del ${longDay(i.period_start)} al ${longDay(i.period_end)}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black tabular-nums">{money(i.amount, i.currency)}</p>
                  <span className={`mt-1 inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${tone}`}>{label}</span>
                </div>
              </div>
              {(Number(i.discount_amount) > 0 || i.provider_transaction_id) && (
                <dl className="mt-4 grid gap-1 border-t border-line pt-3 text-xs text-muted sm:grid-cols-2">
                  {Number(i.discount_amount) > 0 && (
                    <div>
                      <dt className="inline">Descuento: </dt>
                      <dd className="inline">{money(Number(i.discount_amount), i.currency)} sobre {money(Number(i.subtotal_amount), i.currency)}</dd>
                    </div>
                  )}
                  {i.provider_transaction_id && (
                    <div className="sm:text-right">
                      <dt className="inline">Transacción: </dt>
                      <dd className="inline font-mono">{i.provider_transaction_id}</dd>
                    </div>
                  )}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-8 max-w-3xl text-sm text-muted">
        ¿Un pago no aparece o tienes un problema con un cobro? Escríbenos <ContactWays />. Conoce tus derechos de retracto y
        reversión en los <Link href="/terminos#retracto" className="font-bold text-paper hover:text-brand">Términos y condiciones</Link>.
      </p>
    </>
  );
}

export default function MyPaymentsPage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mis pagos</h1>
      <Suspense fallback={<div className="h-40 max-w-3xl animate-pulse rounded-3xl bg-surface" />}>
        <Payments />
      </Suspense>
    </>
  );
}

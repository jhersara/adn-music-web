import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = { title: "Resultado del pago", robots: { index: false } };

type Tx = { status: string; reference: string; amount_in_cents: number; currency: string; payment_method_type?: string };

/** Consulta la transacción en la API pública de Wompi (no necesita llaves). Solo informa: la inscripción la activa el webhook. */
async function getTransaction(id: string, env: string): Promise<Tx | null> {
  if (!/^[0-9a-z-]{6,80}$/i.test(id)) return null;
  const host = env === "test" ? "https://sandbox.wompi.co" : "https://production.wompi.co";
  try {
    const res = await fetch(`${host}/v1/transactions/${encodeURIComponent(id)}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Tx };
    return json.data?.reference?.startsWith("adn-") ? json.data : null;
  } catch {
    return null;
  }
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);

async function Result({ searchParams }: { searchParams: PageProps<"/pago/resultado">["searchParams"] }) {
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : "";
  const env = typeof sp.env === "string" ? sp.env : "";
  const tx = id ? await getTransaction(id, env) : null;
  const status = tx?.status ?? "UNKNOWN";

  const view =
    status === "APPROVED"
      ? { Icon: CheckCircle2, tone: "text-success", title: "¡Pago aprobado!", text: "Tu inscripción se activa en unos segundos. Ya puedes entrar a tu panel." }
      : status === "PENDING"
        ? { Icon: Clock, tone: "text-brand", title: "Tu pago está en proceso", text: "Algunos medios, como PSE, tardan unos minutos. Cuando el banco lo confirme, el curso aparecerá en tu panel." }
        : status === "UNKNOWN"
          ? { Icon: Clock, tone: "text-brand", title: "Estamos confirmando tu pago", text: "Si el pago se completó, el curso aparecerá en tu panel en unos minutos." }
          : { Icon: XCircle, tone: "text-danger", title: "El pago no se completó", text: "No se hizo ningún cobro. Puedes intentarlo de nuevo con otro medio de pago." };

  return (
    <div className="mx-auto max-w-xl text-center">
      <view.Icon size={56} aria-hidden="true" className={`mx-auto ${view.tone}`} />
      <h1 className="display mt-6 text-[clamp(2.2rem,7vw,3.6rem)]">{view.title}</h1>
      <p className="mt-4 text-muted">{view.text}</p>
      {tx && (
        <dl className="mx-auto mt-8 grid max-w-sm grid-cols-2 gap-x-4 gap-y-2 rounded-2xl border border-line p-5 text-left text-sm">
          <dt className="text-muted">Valor</dt>
          <dd className="text-right font-semibold tabular-nums">{money(tx.amount_in_cents, tx.currency)}</dd>
          <dt className="text-muted">Transacción</dt>
          <dd className="truncate text-right font-mono text-xs">{id}</dd>
        </dl>
      )}
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="/panel" className="btn btn-primary">Ir a mi panel</Link>
        {status !== "APPROVED" && <Link href="/cursos" className="btn btn-ghost">Volver a los cursos</Link>}
      </div>
    </div>
  );
}

export default function PaymentResultPage({ searchParams }: PageProps<"/pago/resultado">) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="px-5 py-24 md:py-32">
        <Suspense fallback={<div className="mx-auto h-64 max-w-xl animate-pulse rounded-3xl bg-surface" />}>
          <Result searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

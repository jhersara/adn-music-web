import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getPaymentResult, type PaymentResult } from "@/lib/payment-result";

export const metadata: Metadata = { title: "Resultado del pago", robots: { index: false } };

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);

async function Result({ searchParams }: { searchParams: PageProps<"/pago/resultado">["searchParams"] }) {
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : "";
  const tx: PaymentResult | null = id ? await getPaymentResult(id) : null;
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
      {tx?.amountInCents != null && (
        <dl className="mx-auto mt-8 grid max-w-sm grid-cols-2 gap-x-4 gap-y-2 rounded-2xl border border-line p-5 text-left text-sm">
          <dt className="text-muted">Valor</dt>
          <dd className="text-right font-semibold tabular-nums">{money(tx.amountInCents, tx.currency ?? "COP")}</dd>
          <dt className="text-muted">Transacción</dt>
          <dd className="truncate text-right font-mono text-xs">{id}</dd>
        </dl>
      )}
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href={tx?.subscription ? "/panel/suscripcion" : "/panel"} className="btn btn-primary">
          {tx?.subscription ? "Ver mi suscripción" : "Ir a mi panel"}
        </Link>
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

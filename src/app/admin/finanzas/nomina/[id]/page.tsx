import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PrintButton } from "@/components/admin/print-button";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { date, money } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Desprendible de nómina" };

const STATUS: Record<string, string> = { draft: "Borrador", review: "En revisión", approved: "Aprobada", paid: "Pagada", cancelled: "Cancelada" };

async function Receipt({ params }: { params: PageProps<"/admin/finanzas/nomina/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  // La tabla de nóminas no se puede leer directamente: se toma de la función de finanzas (solo administradores).
  const { data: finance } = await supabase.rpc("get_admin_finance");
  type Payroll = {
    id: string;
    teacher: { id: string; name: string } | null;
    payment_method_snapshot: unknown;
    period_start: string;
    period_end: string;
    payment_mode: string;
    validated_sessions_count: number;
    status: string;
    receipt_number: string | null;
    currency: string;
    base_amount: number;
    deductions: number;
    net_amount: number;
    notes: string | null;
    paid_at: string | null;
  };
  const p = ((finance as { payrolls?: Payroll[] } | null)?.payrolls ?? []).find((x) => x.id === id);
  if (!p) notFound();
  const method = p.payment_method_snapshot as { type?: string; providerName?: string; holderName?: string; accountLast4?: string } | null;
  const { data: profile } = p.teacher ? await supabase.from("profiles").select("city,country").eq("id", p.teacher.id).maybeSingle() : { data: null };
  const teacher = p.teacher ? { name: p.teacher.name, city: profile?.city ?? null, country: profile?.country ?? null } : null;

  const rows: [string, string][] = [
    ["Maestro", teacher?.name ?? "—"],
    ["Ubicación", [teacher?.city, teacher?.country].filter(Boolean).join(", ") || "—"],
    ["Periodo", `${date(p.period_start)} — ${date(p.period_end)}`],
    ["Modalidad", p.payment_mode === "monthly" ? "Mensualidad fija" : "Por clase validada"],
    ["Clases validadas", String(p.validated_sessions_count)],
    ["Método de pago", method ? `${method.providerName || method.type} · ${method.holderName} · ••••${method.accountLast4}` : "Sin método registrado"],
    ["Estado", STATUS[p.status] ?? p.status],
    ["Número de recibo", p.receipt_number ?? "Se asigna al registrar el pago"],
  ];

  return (
    <article className="max-w-2xl rounded-2xl border border-line bg-ink-soft p-6 print:border-0 print:bg-white print:p-0 print:text-black">
      <header className="mb-6 flex items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-muted uppercase print:text-black">ADN Music · Desprendible de pago</p>
          <h2 className="mt-2 text-2xl font-black">{money(p.net_amount, p.currency)}</h2>
          <p className="text-sm text-muted print:text-black">Valor neto</p>
        </div>
        <PrintButton />
      </header>
      <dl className="grid gap-3 text-sm sm:grid-cols-[180px_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted print:text-black">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <dl className="mt-6 grid gap-2 border-t border-line pt-5 text-sm tabular-nums">
        <div className="flex justify-between"><dt>Base</dt><dd>{money(p.base_amount, p.currency)}</dd></div>
        <div className="flex justify-between"><dt>Deducciones</dt><dd>− {money(p.deductions, p.currency)}</dd></div>
        <div className="flex justify-between text-base font-black"><dt>Neto a pagar</dt><dd>{money(p.net_amount, p.currency)}</dd></div>
      </dl>
      {p.notes && <p className="mt-5 text-sm text-muted print:text-black">Notas: {p.notes}</p>}
      {p.paid_at && <p className="mt-5 text-xs text-muted print:text-black">Pagada el {date(p.paid_at, true)}</p>}
    </article>
  );
}

export default function PayrollReceiptPage({ params }: PageProps<"/admin/finanzas/nomina/[id]">) {
  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Desprendible de nómina" back={{ href: "/admin/finanzas?tab=nomina", label: "Nómina" }} />
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Receipt params={params} />
      </Suspense>
    </>
  );
}

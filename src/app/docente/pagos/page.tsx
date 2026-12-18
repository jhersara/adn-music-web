import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/teacher/action-form";
import { TextField, inputClass } from "@/components/teacher/fields";
import { savePaymentMethod } from "@/lib/teacher-actions";
import { money, shortDate } from "@/lib/panel";
import { teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = { title: "Mis pagos", robots: { index: false } };

type Finance = {
  balance: { currency: string; total_sales: number; pending_amount: number; paid_amount: number } | null;
  invoices: {
    id: string;
    amount: number;
    currency: string;
    purchase_type: string;
    academy_commission_rate: number | null;
    academy_commission_amount: number | null;
    teacher_net_amount: number | null;
    paid_at: string | null;
    updated_at: string;
    course: { id: string; title: string } | null;
  }[];
  payouts: { id: string; amount: number; currency: string; method: string | null; external_reference: string | null; processed_at: string | null; created_at: string }[];
  payrolls: { id: string; period_start: string; period_end: string; net_amount: number; currency: string; status: string; validated_sessions_count: number; receipt_number: string | null }[];
  payments: { id: string; amount: number; currency: string; status: string; period: string | null; paid_at: string | null; created_at: string }[];
  payment_method: { type: string; provider_name: string | null; holder_name: string; account_last4: string; verification_status: string; verification_notes: string | null } | null;
  profile: { complete: boolean; missing: string[] };
};

const STATUS: Record<string, string> = { draft: "Borrador", pending: "Pendiente", approved: "Aprobada", paid: "Pagada", cancelled: "Cancelada", failed: "Fallida" };
const PAYOUT_METHOD: Record<string, string> = { nequi: "Nequi", bank_transfer: "Transferencia", cash: "Efectivo", other: "Otro" };
const METHOD: Record<string, string> = { nequi: "Nequi", bank_account: "Cuenta bancaria", other: "Otro" };
const VERIFY: Record<string, [string, string]> = { pending: ["En verificación", "text-brand"], verified: ["Verificado", "text-success"], rejected: ["Rechazado", "text-danger"] };

async function Payments() {
  const { supabase } = await teacherPortal("/docente/pagos");
  const { data } = await supabase.rpc("get_teacher_finance");
  const f = data as Finance | null;
  if (!f) return <p className="text-muted">No pudimos cargar tus pagos. Intenta de nuevo en un momento.</p>;
  const cur = f.balance?.currency ?? "COP";
  const m = f.payment_method;
  const sales = (f.invoices ?? []).filter((i) => Number(i.teacher_net_amount ?? 0) > 0);
  const [vLabel, vTone] = m ? (VERIFY[m.verification_status] ?? [m.verification_status, "text-muted"]) : ["", ""];

  return (
    <div className="grid gap-14">
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ["Por pagarte", f.balance?.pending_amount],
          ["Pagado", f.balance?.paid_amount],
          ["Ventas de tus cursos", f.balance?.total_sales],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-line bg-ink-soft p-5">
            <dt className="text-xs font-bold tracking-[0.12em] text-muted uppercase">{label}</dt>
            <dd className="mt-2 text-2xl font-black tabular-nums">{money(value as number, cur)}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="t-ventas">
        <h2 id="t-ventas" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Ventas de tus cursos</h2>
        {sales.length ? (
          <ul className="mt-4 grid gap-2">
            {sales.map((i) => (
              <li key={i.id} className="grid gap-1 rounded-2xl border border-line p-4 text-sm sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6">
                <span>
                  <span className="block font-bold">{i.course?.title ?? (i.purchase_type === "custom_class" ? "Clase personalizada" : "Curso")}</span>
                  <span className="text-muted">
                    {shortDate(i.paid_at ?? i.updated_at)} · Precio {money(i.amount, i.currency)} · Academia {Number(i.academy_commission_rate ?? 0)}% ({money(i.academy_commission_amount ?? 0, i.currency)})
                  </span>
                </span>
                <span className="font-black tabular-nums sm:text-right">
                  <span className="block text-xs font-semibold text-muted sm:hidden">Para ti</span>
                  {money(i.teacher_net_amount ?? 0, i.currency)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Aún no tienes ventas. Crea tus propios cursos en{" "}
            <Link href="/docente/cursos" className="font-bold text-paper hover:text-brand">
              Mis cursos
            </Link>
            ; cuando la academia los apruebe y alguien los compre, aquí verás cuánto te corresponde.
          </p>
        )}
        {(f.payouts ?? []).length > 0 && (
          <>
            <h3 className="mt-10 text-xs font-bold tracking-[0.12em] text-muted uppercase">Lo que la academia ya te pagó por tus ventas</h3>
            <ul className="mt-4 grid gap-2">
              {f.payouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 rounded-xl border border-line p-3 text-sm">
                  <span>
                    {shortDate(p.processed_at ?? p.created_at)} · {PAYOUT_METHOD[p.method ?? ""] ?? "Pago"}
                    {p.external_reference ? <span className="text-muted"> · Ref. {p.external_reference}</span> : null}
                  </span>
                  <span className="font-bold tabular-nums">{money(p.amount, p.currency)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="grid gap-14 lg:grid-cols-2">
        <section aria-labelledby="t-nominas">
          <h2 id="t-nominas" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Liquidaciones</h2>
          {f.payrolls.length ? (
            <ul className="mt-4 grid gap-2">
              {f.payrolls.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 rounded-2xl border border-line p-4 text-sm">
                  <span>
                    <span className="block font-bold">{shortDate(p.period_start)} – {shortDate(p.period_end)}</span>
                    <span className="text-muted">{p.validated_sessions_count} clases · {STATUS[p.status] ?? p.status}</span>
                  </span>
                  <span className="font-black tabular-nums">{money(p.net_amount, p.currency)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">Aún no tienes liquidaciones. La academia las genera con las clases aprobadas de cada periodo.</p>
          )}
          {f.payments.length > 0 && (
            <>
              <h3 className="mt-10 text-xs font-bold tracking-[0.12em] text-muted uppercase">Pagos registrados</h3>
              <ul className="mt-4 grid gap-2">
                {f.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 rounded-xl border border-line p-3 text-sm">
                    <span>{p.period ?? shortDate(p.paid_at ?? p.created_at)} · {STATUS[p.status] ?? p.status}</span>
                    <span className="font-bold tabular-nums">{money(p.amount, p.currency)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="t-metodo">
          <h2 id="t-metodo" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">Dónde recibes tus pagos</h2>
          {m && (
            <div className="mt-4 rounded-2xl border border-line bg-ink-soft p-5 text-sm">
              <p className="font-bold">{METHOD[m.type] ?? m.type}{m.provider_name ? ` · ${m.provider_name}` : ""}</p>
              <p className="mt-1 text-muted">{m.holder_name} · termina en {m.account_last4}</p>
              <p className={`mt-2 font-bold ${vTone}`}>{vLabel}</p>
              {m.verification_status === "rejected" && m.verification_notes && <p className="mt-1 text-muted">{m.verification_notes}</p>}
            </div>
          )}
          {!f.profile.complete ? (
            <p className="mt-4 text-sm text-muted">
              Para registrar dónde recibes tus pagos, primero completa en <Link href="/docente/perfil" className="font-bold text-paper hover:text-brand">tu perfil</Link>: {f.profile.missing.join(", ")}.
            </p>
          ) : (
            <details className="mt-4" open={!m}>
              <summary className="cursor-pointer text-sm font-bold text-brand">{m ? "Cambiar método de pago" : "Registrar método de pago"}</summary>
              <div className="mt-4">
                <ActionForm action={savePaymentMethod} submit="Guardar método de pago">
                  <div className="grid gap-1">
                    <label htmlFor="pm-type" className="text-xs font-semibold text-muted">Tipo</label>
                    <select id="pm-type" name="type" defaultValue={m?.type ?? "nequi"} className={inputClass}>
                      <option value="nequi">Nequi</option>
                      <option value="bank_account">Cuenta bancaria</option>
                      <option value="other">Otro</option>
                    </select>
                  </div>
                  <TextField label="Banco o plataforma (si aplica)" name="providerName" defaultValue={m?.provider_name ?? ""} />
                  <TextField label="Nombre del titular" name="holderName" defaultValue={m?.holder_name ?? ""} required />
                  <TextField label="Número de cuenta o celular" name="account" required />
                  <p className="text-xs text-muted">Se guarda cifrado. Solo verás los últimos 4 dígitos. Al cambiarlo, la academia lo vuelve a verificar.</p>
                </ActionForm>
              </div>
            </details>
          )}
        </section>
      </div>
    </div>
  );
}

export default function TeacherPaymentsPage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mis pagos</h1>
      <Suspense fallback={<div className="h-60 animate-pulse rounded-3xl bg-surface" />}>
        <Payments />
      </Suspense>
    </>
  );
}

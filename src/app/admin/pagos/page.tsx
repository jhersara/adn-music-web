import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, EmptyState, PageHeader, Skeleton, Stat, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { INVOICE_STATUS, date, money, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Pagos" };

type Row = {
  id: string;
  amount: number;
  subtotal_amount: number;
  discount_amount: number;
  academy_commission_amount: number;
  teacher_net_amount: number;
  currency: string;
  status: string;
  payment_provider: string;
  provider_transaction_id: string | null;
  purchase_type: string;
  created_at: string;
  profiles: { name: string } | null;
  courses: { id: string; title: string } | null;
};

const TONE: Record<string, "success" | "neutral" | "danger" | "brand"> = {
  paid: "success",
  pending: "brand",
  failed: "danger",
  refunded: "neutral",
};

const PROVIDER: Record<string, string> = { wompi: "Wompi", stripe: "Stripe", manual: "Manual" };

async function Payments({ searchParams }: { searchParams: PageProps<"/admin/pagos">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const estado = typeof sp.estado === "string" && sp.estado in INVOICE_STATUS ? sp.estado : "";

  let query = supabase
    .from("invoices")
    .select(
      "id,amount,subtotal_amount,discount_amount,academy_commission_amount,teacher_net_amount,currency,status,payment_provider,provider_transaction_id,purchase_type,created_at,profiles!fk_invoices_user_id(name),courses(id,title)",
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (estado) query = query.eq("status", estado);
  const { data, error } = await query.returns<Row[]>();
  const rows = data ?? [];

  // Totales del listado (por moneda, para no mezclar pesos con dólares).
  const paid = rows.filter((r) => r.status === "paid");
  const byCurrency = new Map<string, { total: number; commission: number; teachers: number }>();
  for (const r of paid) {
    const t = byCurrency.get(r.currency) ?? { total: 0, commission: 0, teachers: 0 };
    t.total += Number(r.amount);
    t.commission += Number(r.academy_commission_amount);
    t.teachers += Number(r.teacher_net_amount);
    byCurrency.set(r.currency, t);
  }
  const main = [...byCurrency.entries()].sort((a, b) => b[1].total - a[1].total)[0];

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Cobrado" value={main ? money(main[1].total, main[0]) : money(0)} hint={`${number(paid.length)} pagos aprobados`} />
        <Stat label="Para la academia" value={main ? money(main[1].commission, main[0]) : money(0)} hint="Comisión" />
        <Stat label="Para maestros" value={main ? money(main[1].teachers, main[0]) : money(0)} hint="Neto a pagar" />
        <Stat label="Pendientes" value={number(rows.filter((r) => r.status === "pending").length)} hint="Esperando confirmación" />
      </div>
      {byCurrency.size > 1 && (
        <p className="mb-4 text-xs text-muted">
          Hay pagos en varias monedas; las cifras de arriba son de {main?.[0]}. Otras:{" "}
          {[...byCurrency.entries()].filter(([c]) => c !== main?.[0]).map(([c, t]) => money(t.total, c)).join(" · ")}
        </p>
      )}

      <nav aria-label="Filtrar por estado" className="mb-5 flex flex-wrap gap-1">
        {[["", "Todos"], ...Object.entries(INVOICE_STATUS)].map(([value, label]) => (
          <Link
            key={value || "all"}
            href={value ? `/admin/pagos?estado=${value}` : "/admin/pagos"}
            aria-current={estado === value ? "page" : undefined}
            className="rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-paper aria-[current=page]:border-paper aria-[current=page]:text-paper"
          >
            {label}
          </Link>
        ))}
      </nav>

      {error ? (
        <p role="alert" className="text-sm text-danger">No se pudieron cargar los pagos.</p>
      ) : rows.length === 0 ? (
        <EmptyState title={estado ? "No hay pagos con ese estado." : "Aún no hay pagos."}>
          Cuando conectemos Wompi, cada compra aparecerá aquí con su estado, el descuento aplicado y lo que le corresponde a la academia y al maestro.
        </EmptyState>
      ) : (
        <Table
          label="Pagos"
          head={
            <>
              <th scope="col">Fecha</th>
              <th scope="col">Estudiante</th>
              <th scope="col">Concepto</th>
              <th scope="col" className="text-right">Valor</th>
              <th scope="col" className="text-right">Descuento</th>
              <th scope="col">Medio</th>
              <th scope="col">Estado</th>
            </>
          }
        >
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap text-muted">{date(r.created_at, true)}</td>
              <td className="font-semibold">{r.profiles?.name ?? "—"}</td>
              <td>{r.courses ? <Link href={`/admin/cursos/${r.courses.id}`} className="hover:underline">{r.courses.title}</Link> : r.purchase_type === "custom_class" ? "Clase personalizada" : "—"}</td>
              <td className="text-right font-semibold tabular-nums">{money(r.amount, r.currency)}</td>
              <td className="text-right text-muted tabular-nums">{Number(r.discount_amount) > 0 ? money(r.discount_amount, r.currency) : "—"}</td>
              <td className="text-muted">
                {PROVIDER[r.payment_provider] ?? r.payment_provider}
                {r.provider_transaction_id && <span className="block font-mono text-[11px]">{r.provider_transaction_id.slice(0, 18)}</span>}
              </td>
              <td><Badge tone={TONE[r.status] ?? "neutral"}>{INVOICE_STATUS[r.status] ?? r.status}</Badge></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

export default function PaymentsPage(props: PageProps<"/admin/pagos">) {
  return (
    <>
      <PageHeader title="Pagos" description="Todas las compras: aprobadas, pendientes y fallidas. Solo lectura; los estados los actualiza la pasarela." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Payments searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

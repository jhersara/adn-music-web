import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { EditContract, NewContract, PayoutButton, PayrollForm, type Contract } from "@/components/admin/finance";
import { RowAction } from "@/components/admin/row-action";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, Stat, Table, Tabs } from "@/components/admin/ui";
import { deactivateContract, reviewClassLog, reviewPaymentMethod, setPayrollStatus } from "@/lib/admin/finance-actions";
import { requireAdmin } from "@/lib/admin/guard";
import { date, money, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Finanzas docentes" };

type Person = { id: string; name: string; email: string };
type Finance = {
  teachers: Person[];
  balances: { id: string; currency: string; total_sales: number; total_commission: number; pending_amount: number; paid_amount: number; teacher: Person }[];
  contracts: (Contract & { teacher: Person })[];
  payments: { id: string; amount: number; currency: string; period: string | null; status: string; paid_at: string | null; method: string | null; reference: string | null; teacher: Person }[];
  class_logs: {
    id: string;
    class_date: string;
    status: string;
    evidence_url: string | null;
    notes: string | null;
    rejection_reason: string | null;
    teacher: Person;
    session: { title: string } | null;
    course: { title: string } | null;
  }[];
  payrolls: {
    id: string;
    period_start: string;
    period_end: string;
    payment_mode: string;
    validated_sessions_count: number;
    net_amount: number;
    currency: string;
    status: string;
    receipt_number: string | null;
    teacher: Person;
  }[];
  payment_methods: {
    id: string;
    type: string;
    provider_name: string | null;
    holder_name: string;
    account_last4: string | null;
    verification_status: string;
    verification_notes: string | null;
    teacher: Person & { phone: string | null; city: string | null; country: string | null; address: string | null };
  }[];
};

const MODE: Record<string, string> = { per_class: "Por clase", monthly: "Mensual" };
const STATUS: Record<string, [string, "success" | "brand" | "danger" | "neutral"]> = {
  active: ["Activo", "success"],
  inactive: ["Inactivo", "neutral"],
  terminated: ["Terminado", "neutral"],
  pending: ["Pendiente", "brand"],
  approved: ["Aprobada", "success"],
  rejected: ["Rechazada", "danger"],
  draft: ["Borrador", "neutral"],
  review: ["En revisión", "brand"],
  paid: ["Pagada", "success"],
  cancelled: ["Cancelada", "neutral"],
  verified: ["Verificado", "success"],
  failed: ["Fallido", "danger"],
};
const status = (s: string) => {
  const [label, tone] = STATUS[s] ?? [s, "neutral" as const];
  return <Badge tone={tone}>{label}</Badge>;
};
const Who = ({ p }: { p: Person }) => (
  <>
    <p className="font-semibold">{p?.name ?? "Maestro"}</p>
    <p className="text-xs text-muted">{p?.email}</p>
  </>
);

const TABS = [
  { key: "resumen", label: "Resumen" },
  { key: "contratos", label: "Contratos" },
  { key: "clases", label: "Clases y evidencias" },
  { key: "nomina", label: "Nómina" },
  { key: "metodos", label: "Métodos de pago" },
];

async function FinanceContent({ searchParams }: { searchParams: PageProps<"/admin/finanzas">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.some((t) => t.key === sp.tab) ? String(sp.tab) : "resumen";
  const { data, error } = await supabase.rpc("get_admin_finance");
  const f = (data ?? {}) as Finance;
  const teachers = f.teachers ?? [];
  const contracts = f.contracts ?? [];
  const logs = f.class_logs ?? [];
  const payrolls = f.payrolls ?? [];
  const methods = f.payment_methods ?? [];
  const payments = f.payments ?? [];
  const balances = f.balances ?? [];

  const pendingLogs = logs.filter((l) => l.status === "pending").length;
  const openPayrolls = payrolls.filter((p) => !["paid", "cancelled"].includes(p.status));
  const pendingMethods = methods.filter((m) => m.verification_status === "pending").length;
  const paidThisYear = payments.filter((p) => p.status === "paid" && p.paid_at?.startsWith(String(new Date().getFullYear())));
  const mainCurrency = paidThisYear[0]?.currency ?? openPayrolls[0]?.currency ?? "COP";

  return (
    <>
      <Tabs
        current={tab}
        items={TABS.map((t) => ({
          ...t,
          href: t.key === "resumen" ? "/admin/finanzas" : `/admin/finanzas?tab=${t.key}`,
          label:
            t.key === "clases" && pendingLogs
              ? `${t.label} (${pendingLogs})`
              : t.key === "metodos" && pendingMethods
                ? `${t.label} (${pendingMethods})`
                : t.label,
        }))}
      />
      {error && <p role="alert" className="mb-6 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm">No se pudieron cargar las finanzas.</p>}

      {tab === "resumen" && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Contratos activos" value={number(contracts.filter((c) => c.status === "active").length)} hint={`${number(teachers.length)} maestros activos`} />
            <Stat label="Clases por validar" value={number(pendingLogs)} hint="Evidencias enviadas por maestros" />
            <Stat
              label="Nóminas abiertas"
              value={number(openPayrolls.length)}
              hint={openPayrolls.length ? `${money(openPayrolls.reduce((s, p) => s + Number(p.net_amount), 0), openPayrolls[0].currency)} por pagar` : "Nada por pagar"}
            />
            <Stat label={`Pagado en ${new Date().getFullYear()}`} value={money(paidThisYear.reduce((s, p) => s + Number(p.amount), 0), mainCurrency)} hint={`${number(paidThisYear.length)} pagos`} />
          </div>

          <Card className="mb-6">
            <CardHeader title="Cómo se calcula el pago a maestros" />
            <div className="grid gap-2 p-5 text-sm text-muted">
              <p>
                <strong className="text-paper">Por clase:</strong> solo cuentan las clases dictadas con evidencia aprobada, multiplicadas por la tarifa del contrato.
              </p>
              <p>
                <strong className="text-paper">Mensual:</strong> se paga el valor fijo del contrato activo en el periodo.
              </p>
              <p>
                Pasos: el maestro sube la evidencia → la apruebas en «Clases y evidencias» → generas la nómina del periodo → la envías a revisión, la apruebas y registras el pago. Para aprobar, el maestro
                necesita un método de pago verificado y sus datos completos.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Últimos pagos a maestros" />
            {payments.length ? (
              <div className="p-4">
                <Table label="Pagos a maestros" head={<><th>Maestro</th><th>Periodo</th><th>Valor</th><th>Método</th><th>Recibo</th><th>Estado</th></>}>
                  {payments.slice(0, 20).map((p) => (
                    <tr key={p.id}>
                      <td><Who p={p.teacher} /></td>
                      <td className="text-muted">{p.period ?? "—"}</td>
                      <td className="font-semibold tabular-nums">{money(p.amount, p.currency)}</td>
                      <td className="text-muted">{p.method ?? "—"}</td>
                      <td className="text-muted">{p.reference ?? "—"}</td>
                      <td>{status(p.status)}</td>
                    </tr>
                  ))}
                </Table>
              </div>
            ) : (
              <p className="p-5 text-sm text-muted">Todavía no hay pagos registrados.</p>
            )}
          </Card>

          {balances.some((b) => Number(b.total_sales) > 0) && (
            <Card className="mt-6">
              <CardHeader title="Ventas de cursos propios y clases 1 a 1" />
              <p className="px-5 pt-4 text-sm text-muted">
                Lo que vendió cada maestro con sus propios cursos y clases personalizadas. «Por pagar» es su parte, ya sin la comisión de la academia.
              </p>
              <div className="p-4">
                <Table label="Ventas de maestros" head={<><th>Maestro</th><th>Ventas</th><th>Academia</th><th>Por pagar</th><th>Pagado</th><th><span className="sr-only">Acciones</span></th></>}>
                  {balances.map((b) => (
                    <tr key={b.id}>
                      <td><Who p={b.teacher} /></td>
                      <td className="tabular-nums">{money(b.total_sales, b.currency)}</td>
                      <td className="tabular-nums text-muted">{money(b.total_commission, b.currency)}</td>
                      <td className="font-semibold tabular-nums">{money(b.pending_amount, b.currency)}</td>
                      <td className="tabular-nums text-muted">{money(b.paid_amount, b.currency)}</td>
                      <td className="text-right">
                        {Number(b.pending_amount) > 0 && (
                          <PayoutButton teacherId={b.teacher.id} teacherName={b.teacher.name} pending={Number(b.pending_amount)} currency={b.currency} />
                        )}
                      </td>
                    </tr>
                  ))}
                </Table>
              </div>
            </Card>
          )}
        </>
      )}

      {tab === "contratos" && (
        <div className="grid gap-6">
          <NewContract teachers={teachers} />
          {teachers.length === 0 && (
            <p className="text-sm text-muted">
              Para asignar un contrato, primero cambia el rol de la persona a «Maestro» en <Link href="/admin/usuarios" className="font-semibold text-paper underline">Usuarios</Link>.
            </p>
          )}
          {contracts.length ? (
            <Table label="Contratos" head={<><th>Maestro</th><th>Modalidad</th><th>Valor</th><th>Vigencia</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></>}>
              {contracts.map((c) => (
                <tr key={c.id}>
                  <td><Who p={c.teacher} /></td>
                  <td>{MODE[c.type] ?? c.type}</td>
                  <td className="font-semibold tabular-nums">{money(c.amount, c.currency)}</td>
                  <td className="text-muted">{date(c.start_date)} — {c.end_date ? date(c.end_date) : "sin fin"}</td>
                  <td>{status(c.status)}</td>
                  <td>
                    <div className="flex flex-wrap gap-4">
                      <EditContract contract={c} />
                      {c.status === "active" && (
                        <RowAction action={deactivateContract} fields={{ id: c.id }} confirm={`¿Desactivar el contrato de ${c.teacher?.name}?`} tone="danger">
                          Desactivar
                        </RowAction>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <EmptyState title="No hay contratos">Asigna un contrato a cada maestro para poder calcular su nómina.</EmptyState>
          )}
        </div>
      )}

      {tab === "clases" &&
        (logs.length ? (
          <Table label="Clases dictadas" head={<><th>Maestro</th><th>Clase</th><th>Fecha</th><th>Evidencia</th><th>Estado</th><th>Acción</th></>}>
            {logs.map((l) => (
              <tr key={l.id}>
                <td><Who p={l.teacher} /></td>
                <td>
                  <p>{l.session?.title ?? l.course?.title ?? "Clase"}</p>
                  {l.notes && <p className="text-xs text-muted">{l.notes}</p>}
                </td>
                <td className="whitespace-nowrap text-muted">{date(l.class_date)}</td>
                <td>
                  {l.evidence_url ? (
                    <a href={`/admin/finanzas/evidencia/${l.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-paper hover:text-brand">
                      Abrir <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{status(l.status)}</td>
                <td>
                  {l.status === "pending" ? (
                    <div className="flex flex-wrap gap-4">
                      <RowAction action={reviewClassLog} fields={{ id: l.id, status: "approved" }} tone="brand">Aprobar</RowAction>
                      <RowAction action={reviewClassLog} fields={{ id: l.id, status: "rejected" }} ask={{ name: "reason", question: "¿Por qué rechazas esta clase? El maestro verá el motivo.", required: true }} tone="danger">
                        Rechazar
                      </RowAction>
                    </div>
                  ) : (
                    <span className="text-xs text-muted">{l.rejection_reason ?? "Revisada"}</span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState title="No hay clases registradas">Cuando un maestro registre una clase dictada con su evidencia, aparecerá aquí para que la apruebes.</EmptyState>
        ))}

      {tab === "nomina" && (
        <div className="grid gap-6">
          <PayrollForm teachers={teachers} />
          {payrolls.length ? (
            <Table label="Nóminas" head={<><th>Maestro</th><th>Periodo</th><th>Modalidad</th><th>Clases</th><th>Neto</th><th>Estado</th><th>Acción</th></>}>
              {payrolls.map((p) => (
                <tr key={p.id}>
                  <td><Who p={p.teacher} /></td>
                  <td className="whitespace-nowrap text-muted">{date(p.period_start)} — {date(p.period_end)}</td>
                  <td>{MODE[p.payment_mode] ?? p.payment_mode}</td>
                  <td className="tabular-nums">{p.validated_sessions_count}</td>
                  <td className="font-semibold tabular-nums">{money(p.net_amount, p.currency)}</td>
                  <td>{status(p.status)}</td>
                  <td>
                    <div className="flex flex-wrap gap-4">
                      {p.status === "draft" && <RowAction action={setPayrollStatus} fields={{ id: p.id, status: "review" }} tone="brand">Enviar a revisión</RowAction>}
                      {p.status === "review" && (
                        <>
                          <RowAction action={setPayrollStatus} fields={{ id: p.id, status: "approved" }} tone="brand">Aprobar</RowAction>
                          <RowAction action={setPayrollStatus} fields={{ id: p.id, status: "draft" }}>Devolver</RowAction>
                        </>
                      )}
                      {p.status === "approved" && (
                        <RowAction action={setPayrollStatus} fields={{ id: p.id, status: "paid" }} confirm={`¿Registrar el pago de ${money(p.net_amount, p.currency)} a ${p.teacher?.name}? Hazlo solo cuando ya hayas transferido el dinero.`} tone="brand">
                          Registrar pago
                        </RowAction>
                      )}
                      {!["paid", "cancelled"].includes(p.status) && (
                        <RowAction action={setPayrollStatus} fields={{ id: p.id, status: "cancelled" }} confirm="¿Cancelar esta nómina? Las clases quedarán libres para otra nómina." tone="danger">
                          Cancelar
                        </RowAction>
                      )}
                      <Link href={`/admin/finanzas/nomina/${p.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-paper">
                        <FileText size={14} aria-hidden="true" /> Ver
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <EmptyState title="No hay nóminas">Genera la primera con el formulario de arriba.</EmptyState>
          )}
        </div>
      )}

      {tab === "metodos" &&
        (methods.length ? (
          <>
            <p className="mb-4 text-sm text-muted">El número completo de cada cuenta está cifrado y nunca se muestra; solo ves los últimos 4 dígitos.</p>
            <Table label="Métodos de pago" head={<><th>Maestro</th><th>Método</th><th>Titular</th><th>Cuenta</th><th>Datos</th><th>Estado</th><th>Acción</th></>}>
              {methods.map((m) => {
                const complete = Boolean(m.teacher?.phone && m.teacher?.address && m.teacher?.city && m.teacher?.country);
                return (
                  <tr key={m.id}>
                    <td><Who p={m.teacher} /></td>
                    <td>{m.provider_name || { nequi: "Nequi", bank_account: "Cuenta bancaria", other: "Otro" }[m.type] || m.type}</td>
                    <td>{m.holder_name}</td>
                    <td className="tabular-nums">••••{m.account_last4}</td>
                    <td>{complete ? <Badge tone="success">Completos</Badge> : <Badge tone="danger">Incompletos</Badge>}</td>
                    <td>
                      {status(m.verification_status)}
                      {m.verification_notes && <p className="mt-1 text-xs text-muted">{m.verification_notes}</p>}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-4">
                        {m.verification_status !== "verified" && <RowAction action={reviewPaymentMethod} fields={{ id: m.id, status: "verified" }} tone="brand">Verificar</RowAction>}
                        {m.verification_status !== "rejected" && (
                          <RowAction action={reviewPaymentMethod} fields={{ id: m.id, status: "rejected" }} ask={{ name: "notes", question: "Motivo del rechazo (el maestro lo verá):", required: true }} tone="danger">
                            Rechazar
                          </RowAction>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          </>
        ) : (
          <EmptyState title="No hay métodos de pago">Cada maestro registra su Nequi o cuenta bancaria desde su panel. Aquí los verificas antes de pagar.</EmptyState>
        ))}
    </>
  );
}

export default function FinancePage({ searchParams }: PageProps<"/admin/finanzas">) {
  return (
    <>
      <PageHeader title="Finanzas docentes" description="Contratos, clases validadas, nómina y métodos de pago de los maestros." />
      <Suspense fallback={<PageSkeleton />}>
        <FinanceContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

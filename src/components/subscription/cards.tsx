import { CalendarClock, CreditCard } from "lucide-react";
import { ManageSubscription } from "@/components/subscription/manage";
import { money } from "@/lib/panel";
import { MODALITY_NAME, type Subscription, longDay } from "@/lib/subscriptions";

export type SubscriptionRow = Subscription & { course: { title: string } | null; method: { label: string } | null };

const TONE = {
  ok: "border-success/40 bg-success/10 text-success",
  wait: "border-brand/40 bg-brand-soft text-brand",
  bad: "border-danger/40 bg-danger/10 text-danger",
  off: "border-line text-muted",
};

/** Estado, explicación y botones de una suscripción, en palabras del estudiante. */
function describe(s: SubscriptionRow, today: string) {
  const price = money(s.amount, s.currency);
  const first = money(Number(s.amount) - Number(s.first_discount), s.currency);
  const due = s.due_on ? longDay(s.due_on) : "";
  switch (s.status) {
    case "waiting":
      if (Number(s.first_discount) >= Number(s.amount))
        return { label: "Cupo apartado", tone: TONE.wait, text: `Cuando se complete el grupo te avisamos y empieza tu primer mes, que es gratis. Después son ${price} al mes.` };
      return { label: "Cupo apartado", tone: TONE.wait, text: `Todavía no te cobramos. Cuando se complete el grupo te avisamos y cobramos el primer mes: ${first}.` };
    case "pending":
      return {
        label: "Falta el primer pago",
        tone: TONE.wait,
        text: s.next_charge_on ? `El ${longDay(s.next_charge_on)} cobramos tu primer mes: ${first}.` : `Paga tu primer mes (${first}) para activar el curso.`,
        pay: s.next_charge_on && s.next_charge_on > today ? "Pagar ya" : "Pagar el primer mes",
      };
    case "active":
      if (s.cancel_at_period_end) return { label: "Cancelada", tone: TONE.off, text: `No te cobramos más. Conservas el acceso hasta el ${due}.` };
      return {
        label: "Al día",
        tone: TONE.ok,
        text: s.next_charge_on ? `El ${longDay(s.next_charge_on)} se cobran ${price} automáticamente.` : `Tu mes va hasta el ${due}. Paga ${price} para continuar.`,
        pay: !s.next_charge_on && s.due_on && Date.parse(s.due_on) - Date.parse(today) <= 3 * 86_400_000 ? "Pagar el próximo mes" : undefined,
      };
    case "past_due":
      return {
        label: "Pago pendiente",
        tone: TONE.bad,
        text: s.next_charge_on ? `El pago de ${price} no pasó. Lo intentamos otra vez el ${longDay(s.next_charge_on)}, o puedes pagarlo ahora.` : `Tu mensualidad venció el ${due}. Paga ${price} para no perder el acceso.`,
        pay: "Pagar ahora",
      };
    case "paused":
      return { label: "En pausa", tone: TONE.bad, text: `Tu avance está guardado. Paga ${price} y sigues donde ibas.`, pay: "Pagar y reactivar" };
    default:
      return { label: "Terminada", tone: TONE.off, text: "Puedes inscribirte otra vez cuando quieras." };
  }
}

/** Tarjetas de «Mi suscripción». */
export function SubscriptionCards({ list, today }: { list: SubscriptionRow[]; today: string }) {
  return (
    <ul className="grid max-w-3xl gap-4">
      {list.map((s) => {
        const d = describe(s, today);
        const open = s.status !== "cancelled";
        return (
          <li key={s.id} className="grid gap-5 rounded-3xl border border-line bg-ink-soft p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="display text-[1.5rem] leading-tight">{s.course?.title ?? "Curso"}</h2>
                <p className="mt-1 text-sm text-muted">{MODALITY_NAME[s.modality]}</p>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${d.tone}`}>{d.label}</span>
            </div>
            <p className="flex items-start gap-2.5 text-[15px]">
              <CalendarClock size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" /> {d.text}
            </p>
            {open && (
              <>
                <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="text-muted">Valor al mes</dt>
                    <dd className="mt-0.5 font-bold tabular-nums">{money(s.amount, s.currency)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Medio de pago</dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 font-bold">
                      <CreditCard size={15} aria-hidden="true" className="shrink-0 text-muted" /> {s.method?.label ?? "Pagas tú cada mes"}
                    </dd>
                  </div>
                </dl>
                <ManageSubscription
                  id={s.id}
                  method={s.method?.label ?? null}
                  canPay={Boolean(d.pay)}
                  payLabel={d.pay ?? ""}
                  canChange={!s.cancel_at_period_end}
                  canCancel={!s.cancel_at_period_end}
                  canResume={s.cancel_at_period_end && s.status === "active"}
                  cancelText={
                    s.status === "active" && s.due_on
                      ? `¿Cancelar tu suscripción? No se harán más cobros y conservas el acceso hasta el ${longDay(s.due_on)}.`
                      : s.status === "waiting" || s.status === "pending"
                        ? "¿Cancelar? Se libera tu cupo y no se te cobra nada."
                        : "¿Cancelar tu suscripción? No se harán más cobros y tu acceso termina ahora."
                  }
                />
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

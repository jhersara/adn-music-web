"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, TicketPercent } from "lucide-react";
import { MethodPicker } from "@/components/subscription/method-picker";
import { applyCoupon } from "@/lib/payments-actions";
import { subscribe } from "@/lib/subscription-actions";
import type { PayMethod } from "@/lib/subscriptions";
import { FreeButton } from "@/components/catalog/offer-buy";

const cop = (v: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v);

type Props = {
  courseId: string;
  slug: string;
  modality: "private" | "group";
  price: number;
  /** true = grupo sin abrir: se aparta el cupo y no se cobra todavía. */
  waiting: boolean;
  /** Fecha del segundo cobro, ya escrita («22 de enero»). */
  nextCharge: string;
};

/** Último paso de una suscripción mensual: cupón, cuánto se paga hoy, cuándo se renueva y el medio de pago. */
export function SubscribeForm(p: Props) {
  const router = useRouter();
  const [coupon, couponAction, checking] = useActionState(applyCoupon, null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const id = useId();
  const applied = coupon?.ok ? coupon : null;
  const first = applied ? applied.final : p.price;

  function send(method: PayMethod | null) {
    setError(null);
    startTransition(async () => {
      const result = await subscribe({ courseId: p.courseId, modality: p.modality, code: applied?.code, accepted: true, method });
      if ("error" in result) return setError(result.error);
      if (result.status === "redirect" && result.url) return window.location.assign(result.url);
      if (result.status === "failed") return setError("El pago no pasó y no se cobró nada. Prueba con otro medio de pago.");
      router.push(`/panel/suscripcion?listo=${result.status}`);
    });
  }

  return (
    <div className="grid gap-6">
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-2xl border border-line p-4 text-sm">
        {applied && (
          <>
            <dt className="text-muted">Cupón {applied.code} (primer mes)</dt>
            <dd className="text-right tabular-nums">−{cop(applied.discount)}</dd>
          </>
        )}
        <dt className="font-extrabold">Hoy pagas</dt>
        <dd className="text-right font-extrabold tabular-nums">{cop(p.waiting ? 0 : first)}</dd>
        {p.waiting ? (
          <dd className="col-span-2 mt-1 text-muted">
            {first === 0
              ? "Apartas tu cupo. Tu primer mes es gratis y empieza cuando se complete el grupo."
              : `Apartas tu cupo. Cobramos el primer mes (${cop(first)}) cuando se complete el grupo, y te avisamos un día antes.`}
            {first !== p.price && <> Después son {cop(p.price)} al mes.</>}
          </dd>
        ) : (
          <>
            <dt className="text-muted">Próximo pago: {p.nextCharge}</dt>
            <dd className="text-right tabular-nums">{cop(p.price)}</dd>
          </>
        )}
      </dl>

      {applied?.final === 0 ? (
        <>
          <p className="text-sm text-muted">
            El cupón cubre tu primer mes. No te cobramos nada solos: te avisamos 3 días antes de que termine y, si no pagas, el acceso queda en pausa.
          </p>
          <FreeButton
            p={{ courseId: p.courseId, slug: p.slug, modality: p.modality, featured: false }}
            code={applied.code}
            label={p.waiting ? "Apartar mi cupo gratis" : "Empezar mi mes gratis"}
          />
        </>
      ) : (
        <>
          {!applied &&
            (open ? (
              <form action={couponAction} className="grid gap-2">
                <input type="hidden" name="courseId" value={p.courseId} />
                <input type="hidden" name="slug" value={p.slug} />
                <input type="hidden" name="modality" value={p.modality} />
                <label htmlFor={id} className="text-sm font-semibold">
                  Código del cupón
                </label>
                <div className="flex gap-2">
                  <input
                    id={id}
                    name="code"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={40}
                    className="h-11 w-full min-w-0 rounded-xl border border-line-strong bg-ink px-3.5 font-mono text-sm uppercase focus:border-paper focus:outline-none"
                  />
                  <button disabled={checking} aria-busy={checking} className="h-11 shrink-0 rounded-xl bg-paper px-4 text-sm font-extrabold text-ink disabled:cursor-wait">
                    {checking ? "…" : "Aplicar"}
                  </button>
                </div>
                {coupon && !coupon.ok && (
                  <p role="alert" key={coupon.at} className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">
                    {coupon.error}
                  </p>
                )}
              </form>
            ) : (
              <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 justify-self-start text-sm font-semibold text-muted hover:text-paper">
                <TicketPercent size={16} aria-hidden="true" /> ¿Tienes un cupón?
              </button>
            ))}
          <MethodPicker
            busy={busy}
            onReady={send}
            submitLabel={(c) => (p.waiting ? "Apartar mi cupo" : c === "MANUAL" ? `Ir a pagar ${cop(first)}` : `Pagar ${cop(first)} y suscribirme`)}
          />
          {error && (
            <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">
              {error}
            </p>
          )}
          <p className="flex items-start gap-1.5 text-xs text-muted">
            <Lock size={13} aria-hidden="true" className="mt-0.5 shrink-0" /> Wompi guarda tu medio de pago. ADN Music nunca ve los datos de tu tarjeta.
          </p>
        </>
      )}
    </div>
  );
}

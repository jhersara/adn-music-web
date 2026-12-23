"use client";

import { useActionState, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, TicketPercent } from "lucide-react";
import { applyCoupon, type CouponState, enrollFreeModality, startCheckout } from "@/lib/payments-actions";
import { type BuyMode, enrollHref } from "@/lib/enroll";

type Props = {
  courseId: string;
  slug: string;
  modality: "recorded" | "private" | "group";
  courseTitle: string;
  offerTitle: string;
  price: number;
  currency: string;
  featured: boolean;
  mode: BuyMode;
};

const money = (value: number, currency: string) =>
  value === 0
    ? "Gratis"
    : new Intl.NumberFormat("es-CO", { style: "currency", currency, maximumFractionDigits: currency === "COP" ? 0 : 2 }).format(value);

/** Fila final de la tarjeta: texto a la izquierda y el botón redondo con flecha a la derecha. */
function Cta({ label, featured, pending }: { label: string; featured: boolean; pending?: boolean }) {
  return (
    <>
      <span>{pending ? "Un momento…" : label}</span>
      <span
        aria-hidden="true"
        className={`grid size-11 shrink-0 place-items-center rounded-full transition-transform duration-300 group-hover/cta:-rotate-45 ${featured ? "bg-ink text-paper" : "bg-brand text-on-brand"}`}
      >
        <ArrowRight size={18} />
      </span>
    </>
  );
}

const ctaClass =
  "group/cta flex w-full cursor-pointer items-center justify-between gap-4 rounded-full py-1 text-left font-extrabold focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-wait";

function Alert({ children, featured }: { children: React.ReactNode; featured: boolean }) {
  return (
    <p role="alert" className={`rounded-xl border p-3 text-sm ${featured ? "border-ink/25 bg-ink/10" : "border-danger/40 bg-danger/10"}`}>
      {children}
    </p>
  );
}

export function FreeButton({ p, code, label }: { p: Pick<Props, "courseId" | "slug" | "modality" | "featured">; code?: string; label: string }) {
  const [state, action, pending] = useActionState(enrollFreeModality, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="courseId" value={p.courseId} />
      <input type="hidden" name="slug" value={p.slug} />
      <input type="hidden" name="modality" value={p.modality} />
      {code && <input type="hidden" name="code" value={code} />}
      <button className={ctaClass} disabled={pending} aria-busy={pending}>
        <Cta label={label} featured={p.featured} pending={pending} />
      </button>
      {state?.error && (
        <Alert key={state.at} featured={p.featured}>
          {state.error}
        </Alert>
      )}
    </form>
  );
}

function CheckoutButton({ p }: { p: Props }) {
  const [state, action, pending] = useActionState(startCheckout, null);
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="courseId" value={p.courseId} />
      <input type="hidden" name="slug" value={p.slug} />
      {open ? (
        <CouponInput id={id} name="discountCode" featured={p.featured} />
      ) : (
        <CouponToggle featured={p.featured} onClick={() => setOpen(true)} />
      )}
      <button className={ctaClass} disabled={pending} aria-busy={pending}>
        <Cta label="Pagar e inscribirme" featured={p.featured} pending={pending} />
      </button>
      {state?.error && (
        <Alert key={state.at} featured={p.featured}>
          {state.error}
        </Alert>
      )}
      <p className={`flex items-center gap-1.5 text-xs ${p.featured ? "text-on-brand/75" : "text-muted"}`}>
        <Lock size={13} aria-hidden="true" /> Pago seguro con Wompi: PSE, Nequi, tarjeta y Bancolombia.
      </p>
    </form>
  );
}

function CouponToggle({ featured, onClick }: { featured: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 justify-self-start text-sm font-semibold underline-offset-2 hover:underline ${featured ? "text-on-brand/80 hover:text-on-brand" : "text-muted hover:text-paper"}`}
    >
      <TicketPercent size={16} aria-hidden="true" /> ¿Tienes un cupón?
    </button>
  );
}

function CouponInput({ id, name, featured, defaultValue }: { id: string; name: string; featured: boolean; defaultValue?: string }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        Código del cupón
      </label>
      <input
        id={id}
        name={name}
        defaultValue={defaultValue}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={40}
        className={`h-11 w-full min-w-0 rounded-xl border px-3.5 font-mono text-sm uppercase focus:outline-none ${
          featured ? "border-ink/30 bg-ink/10 placeholder:text-on-brand/60 focus:border-ink" : "border-line-strong bg-ink focus:border-paper"
        }`}
      />
    </div>
  );
}

/** Inscripción por WhatsApp, correo o Instagram, con cupón opcional que se revisa en la base antes de mostrar el total. */
function ContactButton({ p, whatsapp, email, instagram }: { p: Props; whatsapp: string | null; email: string | null; instagram: string | null }) {
  const [coupon, action, pending] = useActionState(applyCoupon, null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const id = useId();
  const applied = coupon?.ok ? coupon : null;

  if (applied && applied.final === 0) {
    return (
      <div className="grid gap-3">
        <CouponResult p={p} applied={applied} />
        {p.modality !== "recorded" && (
          <p className={`text-sm ${p.featured ? "text-on-brand/80" : "text-muted"}`}>
            El cupón cubre tu primer mes. Después son {money(p.price, p.currency)} al mes: te avisamos 3 días antes y, si no pagas, el acceso queda en pausa.
          </p>
        )}
        <FreeButton p={p} code={applied.code} label={p.modality === "recorded" ? "Inscribirme gratis" : "Empezar mi mes gratis"} />
      </div>
    );
  }

  const total = applied ? applied.final : p.price;
  const text = `Hola, quiero inscribirme en el curso "${p.courseTitle}" en la modalidad ${p.offerTitle} (${money(total, p.currency)}${
    applied ? `, con el cupón ${applied.code}` : ""
  }). Mi correo de la cuenta en ADN Music es: `;
  const target = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`
    : email
      ? `mailto:${email}?subject=${encodeURIComponent(`Inscripción: ${p.courseTitle} · ${p.offerTitle}`)}&body=${encodeURIComponent(text)}`
      : null;

  return (
    <div className="grid gap-3">
      {applied ? (
        <CouponResult p={p} applied={applied} />
      ) : open ? (
        <form action={action} className="grid gap-2">
          <input type="hidden" name="courseId" value={p.courseId} />
          <input type="hidden" name="slug" value={p.slug} />
          <input type="hidden" name="modality" value={p.modality} />
          <div className="flex items-end gap-2">
            <CouponInput id={id} name="code" featured={p.featured} />
            <button
              disabled={pending}
              aria-busy={pending}
              className={`h-11 shrink-0 rounded-xl px-4 text-sm font-extrabold disabled:cursor-wait ${p.featured ? "bg-ink text-paper" : "bg-paper text-ink"}`}
            >
              {pending ? "…" : "Aplicar"}
            </button>
          </div>
          {coupon && !coupon.ok && (
            <Alert key={coupon.at} featured={p.featured}>
              {coupon.error}
              {coupon.login && (
                <>
                  {" "}
                  <Link href={`/login?next=${encodeURIComponent(enrollHref(p.slug, p.modality))}`} className="font-bold underline">
                    Iniciar sesión
                  </Link>
                </>
              )}
            </Alert>
          )}
        </form>
      ) : (
        <CouponToggle featured={p.featured} onClick={() => setOpen(true)} />
      )}
      {target ? (
        <a href={target} target="_blank" rel="noopener noreferrer" className={ctaClass}>
          <Cta label={whatsapp ? "Inscribirme por WhatsApp" : "Inscribirme por correo"} featured={p.featured} />
        </a>
      ) : instagram ? (
        // Instagram no deja escribir el mensaje por la persona: se copia y se muestra para pegarlo en el chat.
        <>
          <a
            href={instagram}
            target="_blank"
            rel="noopener noreferrer"
            className={ctaClass}
            onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}
          >
            <Cta label="Inscribirme por Instagram" featured={p.featured} />
          </a>
          <div className={`rounded-xl border p-3 text-sm ${p.featured ? "border-ink/25" : "border-line text-muted"}`}>
            <p aria-live="polite" className="font-bold">{copied ? "Mensaje copiado: pégalo en el chat." : "Envíanos este mensaje:"}</p>
            <p className="mt-1 select-all">{text}</p>
          </div>
        </>
      ) : (
        <p className={`rounded-xl border p-3 text-center text-sm ${p.featured ? "border-ink/25" : "border-line text-muted"}`}>Las inscripciones abren muy pronto.</p>
      )}
    </div>
  );
}

function CouponResult({ p, applied }: { p: Props; applied: Extract<NonNullable<CouponState>, { ok: true }> }) {
  return (
    <div className={`rounded-2xl border p-4 text-sm ${p.featured ? "border-ink/25 bg-ink/10" : "border-brand/40 bg-brand-soft"}`} aria-live="polite">
      <p className="flex items-center gap-1.5 font-bold">
        <TicketPercent size={16} aria-hidden="true" /> Cupón {applied.code} aplicado
      </p>
      <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 tabular-nums">
        <dt>Precio</dt>
        <dd className="text-right">{money(applied.original, p.currency)}</dd>
        <dt>Descuento</dt>
        <dd className="text-right">−{money(applied.discount, p.currency).replace("Gratis", "$0")}</dd>
        <dt className="font-extrabold">Total</dt>
        <dd className="text-right font-extrabold">{money(applied.final, p.currency)}</dd>
      </dl>
    </div>
  );
}

/** Paso final de la página de pago: cupón, total y botón para inscribirse o pagar. */
export function OfferBuy(p: Props) {
  const m = p.mode;
  if (m.kind === "free") return <FreeButton p={p} label="Confirmar inscripción gratis" />;
  if (m.kind === "checkout") return <CheckoutButton p={p} />;
  if (m.kind === "subscription") return null;
  return <ContactButton p={p} whatsapp={m.whatsapp} email={m.email} instagram={m.instagram} />;
}

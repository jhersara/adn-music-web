"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarClock, Check, CreditCard, LoaderCircle, Smartphone } from "lucide-react";
import { checkNequi, getPaySetup, startNequi } from "@/lib/subscription-actions";
import type { PayMethod, PaySetup } from "@/lib/subscriptions";

type Choice = "CARD" | "NEQUI" | "MANUAL";
type WompiWidget = { open: (done: (r: { payment_source?: { token?: string; type?: string } }) => void) => void };
declare global {
  interface Window {
    WidgetCheckout?: new (options: { publicKey: string; widgetOperation: "tokenize" }) => WompiWidget;
  }
}

const WIDGET = "https://checkout.wompi.co/widget.js";

/** Carga una sola vez la ventana segura de Wompi (ahí se escribe la tarjeta, nunca en esta página). */
function loadWidget() {
  if (window.WidgetCheckout) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = WIDGET;
    script.onload = () => (window.WidgetCheckout ? resolve() : reject(new Error("widget")));
    script.onerror = () => {
      script.remove();
      reject(new Error("widget"));
    };
    document.head.appendChild(script);
  });
}

const OPTIONS: { key: Choice; Icon: typeof CreditCard; title: string; text: string }[] = [
  { key: "CARD", Icon: CreditCard, title: "Tarjeta de crédito o débito", text: "Se cobra sola cada mes." },
  { key: "NEQUI", Icon: Smartphone, title: "Nequi", text: "Lo apruebas una vez y se cobra solo cada mes." },
  { key: "MANUAL", Icon: CalendarClock, title: "Pago yo cada mes", text: "PSE, Bancolombia y otros. Te recordamos la fecha." },
];

function Accept({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm text-muted">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand" />
      <span>{children}</span>
    </label>
  );
}

const link = "font-bold text-paper underline underline-offset-2 hover:text-brand";

/**
 * Elegir cómo pagar y aceptar las condiciones. Al terminar llama a `onReady` con el medio ya aprobado
 * por Wompi, o con null si la persona pagará cada mes por su cuenta.
 */
export function MethodPicker({
  submitLabel,
  manual = true,
  busy,
  onReady,
}: {
  submitLabel: (choice: Choice) => string;
  manual?: boolean;
  busy: boolean;
  onReady: (method: PayMethod | null) => void;
}) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [setup, setSetup] = useState<PaySetup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"idle" | "loading" | "nequi">("idle");
  const [terms, setTerms] = useState(false);
  const [personal, setPersonal] = useState(false);
  const [monthly, setMonthly] = useState(false);
  const [phone, setPhone] = useState("");
  const alive = useRef(true);
  const id = useId();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const auto = choice === "CARD" || choice === "NEQUI";
  const working = busy || step !== "idle";
  const ready = choice === "MANUAL" ? monthly : auto && setup && terms && personal && monthly && (choice === "CARD" || /^3\d{9}$/.test(phone));

  async function pick(next: Choice) {
    setChoice(next);
    setError(null);
    setMonthly(false);
    if (next === "MANUAL" || setup) return;
    setStep("loading");
    const result = await getPaySetup();
    if (!alive.current) return;
    setStep("idle");
    if ("error" in result) setError(result.error);
    else setSetup(result);
  }

  /**
   * Wompi solo deja usar cada aceptación una vez: se pide una nueva por intento, o el segundo fallaría.
   * Si los contratos cambiaron mientras tanto, la persona debe leerlos y aceptarlos otra vez.
   */
  async function finish(type: PayMethod["type"], token: string, shown: PaySetup) {
    setStep("loading");
    const fresh = await getPaySetup();
    if (!alive.current) return;
    setStep("idle");
    if ("error" in fresh) return setError(fresh.error);
    const { terms: t, personal: p } = fresh.contracts;
    if (t.url !== shown.contracts.terms.url || p.url !== shown.contracts.personal.url) {
      setSetup(fresh);
      setTerms(false);
      setPersonal(false);
      return setError("Wompi actualizó sus condiciones. Acéptalas de nuevo para continuar.");
    }
    onReady({ type, token, terms: t.token, personal: p.token });
  }

  async function submit() {
    if (!ready || working) return;
    setError(null);
    if (choice === "MANUAL") return onReady(null);
    if (!setup) return;

    if (choice === "CARD") {
      setStep("loading");
      try {
        await loadWidget();
        new window.WidgetCheckout!({ publicKey: setup.publicKey, widgetOperation: "tokenize" }).open(({ payment_source }) => {
          // La ventana de Wompi también ofrece Nequi: se guarda el medio que la persona eligió de verdad.
          if (payment_source?.token) void finish(payment_source.type === "NEQUI" ? "NEQUI" : "CARD", payment_source.token, setup);
          else setError("Wompi no guardó la tarjeta. Intenta de nuevo.");
        });
      } catch {
        setError("No pudimos abrir la ventana de Wompi. Revisa tu conexión e intenta de nuevo.");
      }
      setStep("idle");
      return;
    }

    setStep("nequi");
    const started = await startNequi(phone);
    if (!alive.current) return;
    if ("error" in started) {
      setStep("idle");
      return setError(started.error);
    }
    // La persona aprueba en su app de Nequi: se revisa cada 3 segundos, máximo 3 minutos.
    for (let i = 0, status = started.status; i < 60 && alive.current; i += 1) {
      if (status === "APPROVED") {
        return finish("NEQUI", started.token, setup);
      }
      if (status === "DECLINED" || status === "ERROR") {
        setStep("idle");
        return setError("Nequi no aprobó la solicitud. Puedes intentarlo de nuevo.");
      }
      await new Promise((r) => setTimeout(r, 3000));
      const check = await checkNequi(started.token);
      if ("status" in check) status = check.status;
    }
    if (!alive.current) return;
    setStep("idle");
    setError("No recibimos tu aprobación en Nequi. Intenta de nuevo.");
  }

  return (
    <div className="grid gap-5">
      <fieldset className="grid gap-2.5" disabled={working}>
        <legend className="mb-2.5 text-sm font-extrabold">¿Cómo quieres pagar?</legend>
        {OPTIONS.filter((o) => manual || o.key !== "MANUAL").map(({ key, Icon, title, text }) => {
          const active = choice === key;
          return (
            <label
              key={key}
              className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border p-3.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${active ? "border-brand bg-brand-soft" : "border-line hover:border-line-strong"}`}
            >
              <input type="radio" name={`${id}-metodo`} checked={active} onChange={() => pick(key)} className="sr-only" />
              <Icon size={22} aria-hidden="true" className={active ? "text-brand" : "text-muted"} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{title}</span>
                <span className="block text-sm text-muted">{text}</span>
              </span>
              <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${active ? "border-brand bg-brand text-on-brand" : "border-line-strong"}`}>
                {active && <Check size={12} strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </fieldset>

      {choice === "NEQUI" && (
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-cel`} className="text-sm font-semibold">
            Celular de tu Nequi
          </label>
          <input
            id={`${id}-cel`}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            disabled={working}
            placeholder="3001234567"
            className="h-12 rounded-xl border border-line-strong bg-ink px-3.5 text-base tabular-nums placeholder:text-muted-2 focus:border-paper focus:outline-none"
          />
        </div>
      )}

      {auto && setup && (
        <div className="grid gap-3">
          <Accept checked={terms} onChange={setTerms}>
            Acepto el{" "}
            <a href={setup.contracts.terms.url} target="_blank" rel="noopener noreferrer" className={link}>
              reglamento de usuarios de Wompi
            </a>
            .
          </Accept>
          <Accept checked={personal} onChange={setPersonal}>
            Acepto la{" "}
            <a href={setup.contracts.personal.url} target="_blank" rel="noopener noreferrer" className={link}>
              autorización de datos personales de Wompi
            </a>
            .
          </Accept>
          <Accept checked={monthly} onChange={setMonthly}>
            Acepto que ADN Music cobre cada mes, el mismo día, el valor de mi modalidad a este medio de pago hasta que yo cancele. Me avisan por correo 3 días antes y puedo cancelar cuando quiera.
          </Accept>
        </div>
      )}
      {choice === "MANUAL" && (
        <Accept checked={monthly} onChange={setMonthly}>
          Acepto la suscripción mensual sin cobro automático: pago cada mes por mi cuenta para conservar el acceso y puedo cancelar cuando quiera.
        </Accept>
      )}

      {step === "nequi" && (
        <p role="status" className="rounded-2xl border border-brand/40 bg-brand-soft p-4 text-sm font-bold">
          Abre tu app de Nequi y acepta la solicitud de ADN Music. No cierres esta página.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">
          {error}
        </p>
      )}

      {choice && (
        <button type="button" onClick={submit} disabled={!ready || working} aria-busy={working} className="btn btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50">
          {working && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {step === "nequi" ? "Esperando a Nequi…" : working ? "Un momento…" : submitLabel(choice)}
        </button>
      )}
    </div>
  );
}

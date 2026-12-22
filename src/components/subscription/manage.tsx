"use client";

import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { RowAction } from "@/components/admin/row-action";
import { toast } from "@/components/toast";
import { MethodPicker } from "@/components/subscription/method-picker";
import { cancelSubscription, changeMethod, paySubscription, resumeSubscription } from "@/lib/subscription-actions";
import type { PayMethod } from "@/lib/subscriptions";

type Props = {
  id: string;
  canPay: boolean;
  canChange: boolean;
  canCancel: boolean;
  canResume: boolean;
  /** Etiqueta del medio guardado («VISA ···· 4242») o null si paga por su cuenta. */
  method: string | null;
  payLabel: string;
  cancelText: string;
};

export function ManageSubscription(p: Props) {
  const [changing, setChanging] = useState(false);
  const [busy, startTransition] = useTransition();

  const pay = (channel: "saved" | "checkout") =>
    startTransition(async () => {
      const r = await paySubscription(p.id, channel);
      if ("error" in r) return void toast.error(r.error);
      if (r.status === "redirect" && r.url) return window.location.assign(r.url);
      if (r.status === "paid") toast.success("Pago recibido. Ya tienes tu mes al día.");
      else if (r.status === "failed") toast.error("El pago no pasó y no se cobró nada. Prueba con otro medio.");
      else toast.info("Estamos confirmando tu pago. Te avisamos en unos minutos.");
    });

  const save = (method: PayMethod | null) =>
    startTransition(async () => {
      const r = await changeMethod(p.id, true, method);
      if ("error" in r) return void toast.error(r.error);
      setChanging(false);
      toast.success(method ? "Medio de pago guardado." : "Listo: desde ahora pagas cada mes por tu cuenta.");
    });

  return (
    <div className="grid gap-5">
      {p.canPay && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => pay(p.method ? "saved" : "checkout")} disabled={busy} aria-busy={busy} className="btn btn-primary btn-sm">
            {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} {p.payLabel}
          </button>
          {p.method && (
            <button type="button" onClick={() => pay("checkout")} disabled={busy} className="btn btn-ghost btn-sm">
              Pagar con otro medio
            </button>
          )}
        </div>
      )}
      {changing && (
        <div className="max-w-md rounded-2xl border border-line-strong p-5">
          <MethodPicker busy={busy} onReady={save} submitLabel={(c) => (c === "MANUAL" ? "Pagar por mi cuenta" : "Guardar medio de pago")} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {p.canChange && (
          <button type="button" onClick={() => setChanging((v) => !v)} aria-expanded={changing} className="text-sm font-semibold text-muted hover:text-paper">
            {changing ? "Cerrar" : "Cambiar medio de pago"}
          </button>
        )}
        {p.canResume && (
          <RowAction action={resumeSubscription} fields={{ id: p.id }} tone="brand">
            Seguir con mi suscripción
          </RowAction>
        )}
        {p.canCancel && (
          <RowAction action={cancelSubscription} fields={{ id: p.id }} confirm={p.cancelText} tone="danger">
            Cancelar suscripción
          </RowAction>
        )}
      </div>
    </div>
  );
}

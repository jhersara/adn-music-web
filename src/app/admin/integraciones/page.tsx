import type { Metadata } from "next";
import { Suspense } from "react";
import { IntegrationForm } from "@/components/admin/integrations";
import { RowAction } from "@/components/admin/row-action";
import { Badge, PageHeader, PageSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { testIntegration, toggleIntegration } from "@/lib/admin/integration-actions";
import { date } from "@/lib/admin/shared";
import { SUPABASE_URL } from "@/lib/env";

export const metadata: Metadata = { title: "Integraciones" };

type Integration = {
  provider: string;
  label: string;
  fields: string[];
  isEnabled: boolean;
  configured: boolean;
  maskedConfig: Record<string, string>;
  lastTestAt: string | null;
  lastTestStatus: string;
  lastTestMessage: string | null;
};

const HELP: Record<string, string> = {
  wompi: "Pagos y suscripciones en Colombia (tarjetas, PSE, Nequi). Las 4 llaves están en comercios.wompi.co, en Desarrolladores. Usa todas de prueba o todas de producción.",
  stripe: "Pagos internacionales con tarjeta.",
  email: "Envío de correos (bienvenida, recordatorios, recibos). Recomendado: Resend.",
  whatsapp: "Recordatorios de clase por WhatsApp Business.",
  storage: "Almacenamiento externo de archivos pesados.",
  video: "Servidor de video para las clases en vivo y las salas de reunión (LiveKit).",
};

async function Integrations() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("get_admin_integrations");
  const items = (data ?? []) as Integration[];
  if (error) return <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm">No se pudieron cargar las integraciones.</p>;

  return (
    <ul className="grid gap-3">
      {items.map((i) => (
        <li key={i.provider}>
          <details className="rounded-2xl border border-line bg-ink-soft open:border-line-strong">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
              <div className="min-w-0">
                <p className="font-bold">{i.label}</p>
                <p className="max-w-2xl text-sm text-muted">{HELP[i.provider] ?? ""}</p>
              </div>
              <div className="flex items-center gap-2">
                {i.configured ? <Badge tone="neutral">Configurada</Badge> : <Badge>Sin configurar</Badge>}
                {i.isEnabled ? <Badge tone="success">Activa</Badge> : <Badge>Inactiva</Badge>}
              </div>
            </summary>
            <div className="grid gap-5 border-t border-line p-5">
              {i.configured && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  <RowAction action={toggleIntegration} fields={{ provider: i.provider, enabled: String(!i.isEnabled) }} tone={i.isEnabled ? "danger" : "brand"}>
                    {i.isEnabled ? "Desactivar" : "Activar"}
                  </RowAction>
                  <RowAction action={testIntegration} fields={{ provider: i.provider }}>
                    Probar conexión
                  </RowAction>
                  {i.lastTestAt && (
                    <span className="text-muted">
                      Última prueba: {date(i.lastTestAt, true)} — {i.lastTestStatus === "success" ? "correcta" : i.lastTestStatus === "failed" ? `falló${i.lastTestMessage ? `: ${i.lastTestMessage}` : ""}` : "sin probar"}
                    </span>
                  )}
                </div>
              )}
              {i.provider === "wompi" && (
                <div className="rounded-xl border border-line p-4 text-sm">
                  <p className="font-bold">URL de eventos</p>
                  <p className="mt-1 text-muted">Cópiala en Wompi, en Desarrolladores, para que cada pago se confirme solo. Hazlo en pruebas y en producción.</p>
                  <code className="mt-2 block font-mono text-xs break-all select-all">{SUPABASE_URL}/functions/v1/payments-webhook?provider=wompi</code>
                </div>
              )}
              <IntegrationForm provider={i.provider} fields={i.fields.filter((f) => !(i.provider === "wompi" && f === "apiBaseUrl"))} masked={i.maskedConfig} enabled={i.isEnabled} />
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

export default function IntegrationsPage() {
  return (
    <>
      <PageHeader
        title="Integraciones"
        description="Credenciales de pagos, correo, WhatsApp y video. Se guardan cifradas en Supabase Vault; solo ves los últimos caracteres."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Integrations />
      </Suspense>
    </>
  );
}

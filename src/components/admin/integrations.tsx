"use client";

import { KeyRound } from "lucide-react";
import { ActionForm, Submit, Toggle } from "@/components/admin/form";
import { saveIntegration } from "@/lib/admin/integration-actions";

const FIELD_LABEL: Record<string, string> = {
  publicKey: "Llave pública",
  privateKey: "Llave privada",
  secretKey: "Llave secreta",
  publishableKey: "Llave publicable",
  webhookSecret: "Secreto del webhook",
  integritySecret: "Secreto de integridad",
  eventsSecret: "Secreto de eventos",
  apiBaseUrl: "URL de la API",
  apiKey: "Llave de la API",
  apiSecret: "Secreto de la API",
  fromEmail: "Correo remitente",
  fromName: "Nombre del remitente",
  accessToken: "Token de acceso",
  phoneNumberId: "ID del número",
  url: "URL",
  serverUrl: "URL del servidor",
  bucket: "Bucket",
  region: "Región",
};
const SECRETISH = /(secret|key|token|password)/i;
const label = (k: string) => FIELD_LABEL[k] ?? k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

export function IntegrationForm({
  provider,
  fields,
  masked,
  enabled,
}: {
  provider: string;
  fields: string[];
  masked: Record<string, string>;
  enabled: boolean;
}) {
  return (
    <ActionForm action={saveIntegration} className="grid gap-4">
      {() => (
        <>
          <input type="hidden" name="provider" value={provider} />
          <input type="hidden" name="fields" value={fields.join(",")} />
          <div className="grid gap-4 md:grid-cols-2">
            {fields.map((k) => {
              const id = `${provider}-${k}`;
              return (
                <div key={k} className="grid gap-1.5">
                  <label htmlFor={id} className="text-sm font-semibold">{label(k)}</label>
                  <input
                    id={id}
                    name={`f_${k}`}
                    type={SECRETISH.test(k) ? "password" : "text"}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={masked[k] ? `Guardado: ${masked[k]}` : "Sin configurar"}
                    className="h-11 rounded-xl border border-line-strong bg-surface px-3.5 font-mono text-sm placeholder:font-sans placeholder:text-muted-2 focus:border-paper focus:outline-none"
                  />
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted">Deja un campo vacío para conservar el valor guardado. Los valores se guardan cifrados y nunca se vuelven a mostrar completos.</p>
          <Toggle name="enabled" label="Activar esta integración" defaultChecked={enabled} />
          <div>
            <Submit>
              <KeyRound size={16} aria-hidden="true" /> Guardar credenciales
            </Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

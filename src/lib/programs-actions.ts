"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ProgramFormState = {
  status: "idle" | "error" | "ok";
  message?: string;
  fields?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

const schema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre completo.").max(160, "Es demasiado largo."),
  email: z.email("Escribe un correo válido.").max(254),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine((v) => !v || /^\+?[0-9 ()-]{7,20}$/.test(v), "Escribe un teléfono válido."),
  church: z.string().trim().max(180, "Es demasiado largo."),
  message: z.string().trim().max(3000, "Máximo 3000 caracteres."),
  privacy: z.literal("on", { error: "Debes aceptar la política de privacidad." }),
});

/** Solicitud pública del programa para esposas de pastores. No requiere cuenta. */
export async function requestPastorsWivesProgram(_: ProgramFormState, fd: FormData): Promise<ProgramFormState> {
  const raw = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  // Trampa para bots: un campo oculto que una persona nunca llena.
  if (raw.website) return { status: "ok" };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: z.flattenError(parsed.error).fieldErrors, values: raw };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_pastors_wives_request", {
    p_name: d.name,
    p_email: d.email.toLowerCase(),
    p_phone: d.phone || null,
    p_church: d.church || null,
    p_message: d.message || null,
    p_accept_policies: true,
  });
  if (error) {
    const own = ["22023", "P0001"].includes(error.code ?? "");
    if (!own) console.error("[programas]", error.code, error.message);
    return { status: "error", message: own ? error.message : "No pudimos enviar tu solicitud. Inténtalo de nuevo en unos minutos.", values: raw };
  }
  return { status: "ok" };
}

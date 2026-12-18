"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type PanelState = { ok?: boolean; message?: string; at?: number } | null;

const done = (ok: boolean, message: string): PanelState => ({ ok, message, at: Date.now() });
const text = (max: number) => z.string().trim().max(max).transform((v) => v || null);

const profileSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre completo.").max(120),
  phone: text(30).refine((v) => !v || /^\+?[0-9 ()-]{7,20}$/.test(v), "Escribe un teléfono válido, con indicativo si es de otro país."),
  city: text(80),
  country: text(80),
  reminder_minutes: z.coerce.number().int().refine((v) => [15, 30, 60, 120, 1440].includes(v)),
});
/** Datos que solo pide el perfil del maestro (pagos y página pública). */
const teacherSchema = z.object({ address: text(200), specialty: text(120), bio: text(2000) });

/** El estudiante actualiza sus datos. La base solo le permite cambiar columnas de su propio perfil (nunca el rol). */
export async function updateMyProfile(_: PanelState, fd: FormData): Promise<PanelState> {
  const parsed = profileSchema.safeParse({
    name: fd.get("name"),
    phone: fd.get("phone") ?? "",
    city: fd.get("city") ?? "",
    country: fd.get("country") ?? "",
    reminder_minutes: fd.get("reminder_minutes") ?? 60,
  });
  if (!parsed.success) return done(false, parsed.error.issues[0]?.message ?? "Revisa los datos.");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");

  const extra = fd.has("address") ? teacherSchema.safeParse({ address: fd.get("address"), specialty: fd.get("specialty") ?? "", bio: fd.get("bio") ?? "" }) : null;
  if (extra && !extra.success) return done(false, "Revisa la dirección, la especialidad y la biografía.");

  const { error } = await supabase
    .from("profiles")
    .update({
      ...parsed.data,
      ...(extra?.data ?? {}),
      notification_email: fd.get("notification_email") === "on",
      notification_whatsapp: fd.get("notification_whatsapp") === "on",
    })
    .eq("id", userId);
  if (error) return done(false, "No pudimos guardar los cambios. Intenta de nuevo.");
  // La especialidad y la biografía del maestro salen en su página pública.
  if (extra) updateTag("teachers");
  refresh();
  return done(true, "Datos guardados.");
}

const answersSchema = z.record(z.uuid(), z.union([z.string().max(10000), z.array(z.string().max(500)).max(50)]));

/** Envía las respuestas de un formulario. La base valida tipos, obligatorias, opciones y archivos. */
export async function submitMyForm(_: PanelState, fd: FormData): Promise<PanelState> {
  const formId = z.uuid().safeParse(fd.get("formId"));
  if (!formId.success) return done(false, "Formulario no válido.");
  let answers: unknown;
  try {
    answers = JSON.parse(String(fd.get("answers") ?? "{}"));
  } catch {
    return done(false, "Las respuestas no tienen un formato válido.");
  }
  const parsed = answersSchema.safeParse(answers);
  if (!parsed.success) return done(false, "Las respuestas no tienen un formato válido.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_form_response", { p_form_id: formId.data, p_answers: parsed.data });
  if (error) return done(false, error.message || "No pudimos enviar tus respuestas.");
  refresh();
  return done(true, "¡Gracias! Recibimos tus respuestas.");
}

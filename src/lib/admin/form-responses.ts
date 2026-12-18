import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Question = { id: string; type: string; label: string; options: string[]; sort_order: number };
export type Response = { id: string; user_id: string; answers: Record<string, unknown>; submitted_at: string; name: string };

/** Respuestas de un formulario con el nombre de quien respondió (lectura permitida por RLS al administrador). */
export async function loadResponses(supabase: SupabaseClient, formId: string) {
  const [{ data: questions }, { data: responses }] = await Promise.all([
    supabase.from("form_questions").select("id,type,label,options,sort_order").eq("form_id", formId).order("sort_order"),
    supabase
      .from("form_responses")
      .select("id,user_id,answers,submitted_at,profile:profiles!fk_form_responses_user_id(name)")
      .eq("form_id", formId)
      .order("submitted_at", { ascending: false })
      .limit(2000),
  ]);
  const rows: Response[] = ((responses ?? []) as unknown as (Omit<Response, "name"> & { profile: { name: string } | null })[]).map((r) => ({
    id: r.id,
    user_id: r.user_id,
    answers: (r.answers ?? {}) as Record<string, unknown>,
    submitted_at: r.submitted_at,
    name: r.profile?.name ?? "Estudiante",
  }));
  return { questions: ((questions ?? []) as Question[]).filter((q) => q.type !== "info"), responses: rows };
}

/** Convierte una respuesta guardada en texto legible. */
export function answerText(value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(answerText).filter(Boolean).join(", ");
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    return String(o.name ?? o.fileName ?? o.path ?? o.url ?? JSON.stringify(o));
  }
  const s = String(value);
  if (s === "yes" || s === "true") return "Sí";
  if (s === "no" || s === "false") return "No";
  return s;
}

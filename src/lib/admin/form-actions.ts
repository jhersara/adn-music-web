"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, ok } from "./errors";
import { QUESTION_TYPES, type ActionState } from "./shared";

const CHOICE = new Set(["single_choice", "multiple_choice", "dropdown"]);

const question = z
  .object({
    id: z.union([z.uuid(), z.literal("")]).optional(),
    type: z.enum(QUESTION_TYPES.map((t) => t.value) as [string, ...string[]]),
    label: z.string().trim().min(1, "Escribe la pregunta.").max(300, "Máximo 300 caracteres."),
    required: z.boolean(),
    options: z.array(z.string().trim().min(1).max(160)).max(20),
    imageUrl: z.string().trim().max(2048).optional(),
  })
  .superRefine((q, ctx) => {
    if (CHOICE.has(q.type)) {
      if (q.options.length < 2) ctx.addIssue({ code: "custom", message: `«${q.label}» necesita al menos 2 opciones.` });
      if (new Set(q.options).size !== q.options.length) ctx.addIssue({ code: "custom", message: `«${q.label}» tiene opciones repetidas.` });
    }
    if (q.type === "image_question" && !/^https:\/\//.test(q.imageUrl ?? "")) {
      ctx.addIssue({ code: "custom", message: `«${q.label}» necesita el enlace https:// de la imagen.` });
    }
  });

const formSchema = z.object({
  id: z.union([z.uuid(), z.literal("")]),
  title: z.string().trim().min(2, "Escribe un título.").max(180, "Máximo 180 caracteres."),
  description: z.string().trim().max(4000, "Máximo 4000 caracteres."),
  status: z.enum(["draft", "published"]),
  course_id: z.union([z.uuid(), z.literal("")]),
  allow_multiple: z.boolean(),
  questions: z.array(question).min(1, "Agrega al menos una pregunta.").max(100, "Máximo 100 preguntas."),
});

export async function saveForm(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  let payload: unknown;
  try {
    payload = JSON.parse(String(fd.get("payload") ?? ""));
  } catch {
    return { status: "error", message: "No se pudo leer el formulario.", at: Date.now() };
  }
  const parsed = formSchema.safeParse(payload);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Revisa el formulario.", at: Date.now() };
  }
  const f = parsed.data;
  const { data, error } = await admin.supabase.rpc("save_manager_form", {
    p_form_id: f.id || null,
    p_title: f.title,
    p_description: f.description || null,
    p_status: f.status,
    p_course_id: f.course_id || null,
    p_allow_multiple_responses: f.allow_multiple,
    p_questions: f.questions.map((q, i) => ({
      id: q.id || undefined,
      type: q.type,
      label: q.label,
      required: q.type === "info" ? false : q.required,
      options: CHOICE.has(q.type) ? q.options : [],
      imageUrl: q.type === "image_question" ? q.imageUrl : undefined,
      sortOrder: i,
    })),
  });
  if (error) return dbError(error);
  if (!f.id) redirect(`/admin/formularios/${(data as { id: string }).id}?creado=1`);
  refresh();
  return ok(f.status === "published" ? "Formulario guardado y publicado." : "Borrador guardado.");
}

export async function setFormStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = z.uuid().safeParse(fd.get("id"));
  const status = z.enum(["draft", "published"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return denied();
  const { error } = await admin.supabase.from("forms").update({ status: status.data }).eq("id", id.data);
  if (error) return dbError(error);
  refresh();
  return ok(status.data === "published" ? "Formulario publicado." : "Formulario ocultado.");
}

export async function deleteForm(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { count } = await admin.supabase.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", id.data);
  if (count) return { status: "error", message: "Tiene respuestas: ocúltalo en lugar de borrarlo.", at: Date.now() };
  const { error } = await admin.supabase.from("forms").delete().eq("id", id.data);
  if (error) return dbError(error);
  redirect("/admin/formularios?borrado=1");
}

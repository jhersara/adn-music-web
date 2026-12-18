"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dbError, denied, invalid, ok } from "@/lib/admin/errors";
import type { ActionState } from "@/lib/admin/shared";

/**
 * Cursos propios del maestro. Toda escritura pasa por funciones de la base (save_teacher_course,
 * submit_teacher_course) que revisan que el curso sea suyo y que esté en borrador o con cambios pedidos.
 */

const uuid = z.uuid();
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const schema = z.object({
  title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(160, "Usa máximo 160 caracteres."),
  short_description: optText(240),
  description: z.string().trim().min(10, "Describe el curso con al menos 10 caracteres.").max(10_000, "Es demasiado largo."),
  price: z
    .string()
    .trim()
    .transform((v) => Number(v.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")))
    .pipe(z.number({ message: "Escribe un número." }).min(0, "No puede ser negativo.").max(99_999_999, "Es demasiado alto.")),
  category: z.enum(["voice", "vocal_technique", "sheet_music", "piano", "guitar", "theory", "other"]),
  level: z.enum(["all", "beginner", "intermediate", "advanced"]),
  mode: z.enum(["live", "recorded", "hybrid"]),
  instrument: optText(80),
  duration: optText(80),
});

async function teacher() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

type CourseRow = z.infer<typeof schema> & { id: string; image_url: string | null };

export async function saveTeacherCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await teacher();
  if (!ctx) return denied();
  const parsed = schema.safeParse({
    title: fd.get("title") ?? "",
    short_description: fd.get("short_description") ?? "",
    description: fd.get("description") ?? "",
    price: fd.get("price") ?? "",
    category: fd.get("category"),
    level: fd.get("level"),
    mode: fd.get("mode"),
    instrument: fd.get("instrument") ?? "",
    duration: fd.get("duration") ?? "",
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const id = fd.get("id") ? uuid.safeParse(fd.get("id")) : null;
  if (id && !id.success) return denied();

  let image: string | null = null;
  if (id?.success) {
    const { data } = await ctx.supabase.from("courses").select("image_url").eq("id", id.data).maybeSingle<{ image_url: string | null }>();
    image = data?.image_url ?? null;
  }
  const { data: courseId, error } = await ctx.supabase.rpc("save_teacher_course", {
    p_course_id: id?.success ? id.data : null,
    p_payload: { ...parsed.data, image_url: image },
  });
  if (error) return dbError(error, "No se pudo guardar el curso.");
  updateTag("courses");
  if (!id) redirect(`/docente/cursos/${courseId as string}?creado=1`);
  return ok("Datos del curso guardados.");
}

/* ---------- Portada ---------- */

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
const MAX_IMAGE = 4 * 1024 * 1024;
const PREFIX = "/storage/v1/object/public/course-media/";
const pathOf = (url: string | null | undefined) => {
  const i = url?.indexOf(PREFIX) ?? -1;
  return url && i >= 0 ? decodeURIComponent(url.slice(i + PREFIX.length)) : null;
};

/** Vuelve a guardar el curso con otra portada (la función de la base exige todos los datos). */
async function setImage(ctx: NonNullable<Awaited<ReturnType<typeof teacher>>>, id: string, imageUrl: string | null) {
  const { data: c } = await ctx.supabase
    .from("courses")
    .select("id,title,short_description,description,price,category,level,mode,instrument,duration,image_url")
    .eq("id", id)
    .eq("teacher_id", ctx.userId)
    .maybeSingle<CourseRow>();
  if (!c) return { error: { message: "Este curso no es tuyo." }, before: null };
  const { id: _id, image_url: before, ...fields } = c;
  void _id;
  const { error } = await ctx.supabase.rpc("save_teacher_course", { p_course_id: id, p_payload: { ...fields, price: String(fields.price), image_url: imageUrl } });
  return { error, before };
}

export async function uploadTeacherCover(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await teacher();
  if (!ctx) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const file = fd.get("cover");
  if (!(file instanceof File) || file.size === 0) return invalid({ cover: ["Elige una imagen."] });
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return invalid({ cover: ["Usa una imagen JPG, PNG, WebP o AVIF."] });
  if (file.size > MAX_IMAGE) return invalid({ cover: ["La imagen pesa más de 4 MB. Redúcela e inténtalo de nuevo."] });

  const path = `teacher-courses/${ctx.userId}/${id.data}-${Date.now()}.${ext}`;
  const bucket = ctx.supabase.storage.from("course-media");
  const { error: upErr } = await bucket.upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (upErr) return { status: "error", message: "No se pudo subir la imagen. Inténtalo de nuevo.", at: Date.now() };

  const { error, before } = await setImage(ctx, id.data, bucket.getPublicUrl(path).data.publicUrl);
  if (error) {
    await bucket.remove([path]);
    return { status: "error", message: error.message || "No se pudo guardar la portada.", at: Date.now() };
  }
  const old = pathOf(before);
  if (old?.startsWith(`teacher-courses/${ctx.userId}/`)) await bucket.remove([old]);
  updateTag("courses");
  return ok("Portada actualizada.");
}

export async function removeTeacherCover(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await teacher();
  if (!ctx) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { error, before } = await setImage(ctx, id.data, null);
  if (error) return { status: "error", message: error.message || "No se pudo quitar la portada.", at: Date.now() };
  const old = pathOf(before);
  if (old?.startsWith(`teacher-courses/${ctx.userId}/`)) await ctx.supabase.storage.from("course-media").remove([old]);
  updateTag("courses");
  return ok("Portada quitada.");
}

/* ---------- Revisión ---------- */

export async function submitTeacherCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await teacher();
  if (!ctx) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { error } = await ctx.supabase.rpc("submit_teacher_course", { p_course_id: id.data });
  if (error) return { status: "error", message: error.message || "No se pudo enviar el curso.", at: Date.now() };
  updateTag("courses");
  return ok("¡Enviado! La academia revisará tu curso y te avisará aquí mismo.");
}

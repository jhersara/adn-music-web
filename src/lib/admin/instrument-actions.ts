"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import { slugify, type ActionState } from "./shared";

const uuid = z.uuid("Identificador no válido.");

const instrumentSchema = z.object({
  name: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(40, "Usa máximo 40 caracteres."),
  slug: z
    .string()
    .trim()
    .transform((v) => slugify(v).slice(0, 40).replace(/-+$/, ""))
    .refine((v) => v.length >= 2, "La dirección necesita al menos 2 caracteres."),
  sort_order: z.coerce.number({ message: "Escribe un número." }).int("Usa un número entero.").min(0).max(9999),
  visible: z.boolean(),
});

/** Al cambiar un instrumento cambia la página de cursos, la portada y las fichas de los cursos. */
function refresh() {
  updateTag("instruments");
  updateTag("courses");
}

/** Crea (y lleva a su edición para subir la foto) o actualiza un instrumento. */
export async function saveInstrument(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = fd.get("id") ? uuid.safeParse(fd.get("id")) : null;
  if (id && !id.success) return denied();

  const g = (k: string) => String(fd.get(k) ?? "");
  const parsed = instrumentSchema.safeParse({
    name: g("name"),
    slug: g("slug") || g("name"),
    sort_order: g("sort_order") || "0",
    visible: id ? fd.get("visible") === "on" : true,
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const values = parsed.data;

  if (!id) {
    // Los nuevos van al final de la lista.
    const { data: last } = await admin.supabase
      .from("instruments")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle<{ sort_order: number }>();
    const { data, error } = await admin.supabase
      .from("instruments")
      .insert({ ...values, sort_order: fd.get("sort_order") ? values.sort_order : Math.min((last?.sort_order ?? 0) + 10, 9999) })
      .select("id")
      .single();
    if (error) return dbError(error);
    refresh();
    redirect(`/admin/cursos/instrumentos/${data.id}?creado=1`);
  }

  const { data: before } = await admin.supabase.from("instruments").select("slug").eq("id", id.data).maybeSingle<{ slug: string }>();
  if (!before) return denied();
  const { error } = await admin.supabase
    .from("instruments")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", id.data);
  if (error) return dbError(error);
  // Si cambió la dirección, los cursos de este instrumento la siguen.
  if (before.slug !== values.slug) {
    await admin.supabase.from("courses").update({ instrument: values.slug }).eq("instrument", before.slug);
  }
  refresh();
  return ok(values.visible ? "Instrumento guardado." : "Instrumento guardado. Está oculto en la página de cursos.");
}

/** Cursos que pertenecen a un instrumento (por su dirección o por su categoría de siempre). */
async function coursesUsing(supabase: NonNullable<Awaited<ReturnType<typeof adminOrNull>>>["supabase"], slug: string, category: string | null) {
  const bySlug = supabase.from("courses").select("id", { count: "exact", head: true }).eq("instrument", slug);
  const byCategory = category
    ? supabase.from("courses").select("id", { count: "exact", head: true }).eq("category", category).is("instrument", null)
    : null;
  const [a, b] = await Promise.all([bySlug, byCategory]);
  return (a.count ?? 0) + (b?.count ?? 0);
}

export async function deleteInstrument(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { data: inst } = await admin.supabase
    .from("instruments")
    .select("slug,category,photo_url")
    .eq("id", id.data)
    .maybeSingle<{ slug: string; category: string | null; photo_url: string | null }>();
  if (!inst) return denied();
  const used = await coursesUsing(admin.supabase, inst.slug, inst.category);
  if (used > 0) {
    return {
      status: "error",
      message: `Hay ${used === 1 ? "1 curso" : `${used} cursos`} con este instrumento. Cámbiales el instrumento o, en vez de borrarlo, ocúltalo.`,
      at: Date.now(),
    };
  }
  const { error } = await admin.supabase.from("instruments").delete().eq("id", id.data);
  if (error) return dbError(error, "No se pudo borrar el instrumento.");
  const path = storagePath(inst.photo_url);
  if (path) await admin.supabase.storage.from("course-media").remove([path]);
  refresh();
  redirect("/admin/cursos/instrumentos?borrado=1");
}

/* ---------- Foto ---------- */

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
const MAX_IMAGE = 4 * 1024 * 1024;
const BUCKET_PREFIX = "/storage/v1/object/public/course-media/";

/** Solo las fotos subidas por nosotros (carpeta instruments/) se borran del Storage. */
function storagePath(url: string | null | undefined) {
  if (!url) return null;
  const i = url.indexOf(BUCKET_PREFIX);
  if (i === -1) return null;
  const path = decodeURIComponent(url.slice(i + BUCKET_PREFIX.length));
  return path.startsWith("instruments/") ? path : null;
}

export async function uploadInstrumentPhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();

  const file = fd.get("cover");
  if (!(file instanceof File) || file.size === 0) return invalid({ cover: ["Elige una imagen."] });
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return invalid({ cover: ["Usa una imagen JPG, PNG, WebP o AVIF."] });
  if (file.size > MAX_IMAGE) return invalid({ cover: ["La imagen pesa más de 4 MB. Redúcela e inténtalo de nuevo."] });

  const path = `instruments/${id.data}/photo-${Date.now()}.${ext}`;
  const { error: upErr } = await admin.supabase.storage
    .from("course-media")
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (upErr) {
    console.error("[admin] subida de foto de instrumento", upErr.message);
    return { status: "error", message: "No se pudo subir la imagen. Inténtalo de nuevo.", at: Date.now() };
  }

  const { data: pub } = admin.supabase.storage.from("course-media").getPublicUrl(path);
  const { data: before } = await admin.supabase.from("instruments").select("photo_url").eq("id", id.data).maybeSingle<{ photo_url: string | null }>();
  const { error } = await admin.supabase
    .from("instruments")
    .update({ photo_url: pub.publicUrl, updated_at: new Date().toISOString() })
    .eq("id", id.data);
  if (error) {
    await admin.supabase.storage.from("course-media").remove([path]);
    return dbError(error);
  }
  const old = storagePath(before?.photo_url);
  if (old) await admin.supabase.storage.from("course-media").remove([old]);
  refresh();
  return ok("Foto actualizada.");
}

export async function removeInstrumentPhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { data: before } = await admin.supabase.from("instruments").select("photo_url").eq("id", id.data).maybeSingle<{ photo_url: string | null }>();
  const { error } = await admin.supabase
    .from("instruments")
    .update({ photo_url: null, updated_at: new Date().toISOString() })
    .eq("id", id.data);
  if (error) return dbError(error);
  const old = storagePath(before?.photo_url);
  if (old) await admin.supabase.storage.from("course-media").remove([old]);
  refresh();
  return ok("Foto quitada.");
}

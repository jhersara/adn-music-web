"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import { internalPath } from "@/lib/safe-next";
import { CURRENCIES, type ActionState } from "./shared";
import { SECTION_DEFAULTS, isAllowedLink, isAllowedPhoto, type HomeSections } from "@/lib/home-sections";

const text = (min: number, max: number) =>
  z.string().trim().min(min, `Usa entre ${min} y ${max} caracteres.`).max(max, `Usa entre ${min} y ${max} caracteres.`);
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa máximo ${max} caracteres.`)
    .transform((v) => v || null);
/** Enlaces internos (/cursos) o externos seguros (https://). */
const link = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || internalPath(v) !== null || /^https:\/\/[^\s]+$/.test(v), "Usa una ruta como /cursos o un enlace https://");

const SECTIONS = [
  "show_announcement_bar",
  "show_featured_courses",
  "show_benefits",
  "show_how_it_works",
  "show_teachers",
  "show_special_programs",
  "show_final_cta",
] as const;

const homeSchema = z.object({
  hero_title: text(5, 120),
  hero_subtitle: text(10, 300),
  hero_cta_label: text(2, 40),
  hero_cta_url: link.refine((v) => v !== "", "Escribe a dónde lleva el botón."),
  benefits_title: text(3, 120),
  benefits_body: text(5, 400),
  meta_title: text(10, 70),
  meta_description: text(30, 170),
});

export async function saveHomepage(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = homeSchema.safeParse(Object.fromEntries(Object.keys(homeSchema.shape).map((k) => [k, String(fd.get(k) ?? "")])));
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const toggles = Object.fromEntries(SECTIONS.map((k) => [k, fd.get(k) === "on"]));
  const { error } = await admin.supabase
    .from("homepage_configs")
    .update({ ...parsed.data, ...toggles, updated_at: new Date().toISOString() })
    .eq("key", "main");
  if (error) return dbError(error);
  updateTag("homepage");
  return ok("Página de inicio actualizada. Los cambios ya están en el sitio.");
}

const announcementSchema = z.object({
  title: text(3, 120),
  body: text(3, 280),
  link_label: optional(40),
  link_url: link.transform((v) => v || null),
  starts_at: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  ends_at: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
});

export async function saveAnnouncement(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = announcementSchema.safeParse({
    title: fd.get("title") ?? "",
    body: fd.get("body") ?? "",
    link_label: fd.get("link_label") ?? "",
    link_url: fd.get("link_url") ?? "",
    starts_at: fd.get("starts_at") ?? "",
    ends_at: fd.get("ends_at") ?? "",
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const v = parsed.data;
  if ((v.link_label && !v.link_url) || (!v.link_label && v.link_url)) {
    return invalid({ link_url: ["Escribe el texto y el enlace del botón, o deja los dos vacíos."] });
  }
  const starts = v.starts_at ? new Date(`${v.starts_at}T00:00:00-05:00`).toISOString() : null;
  const ends = v.ends_at ? new Date(`${v.ends_at}T23:59:59-05:00`).toISOString() : null;
  if (starts && ends && starts > ends) return invalid({ ends_at: ["La fecha final debe ser después de la inicial."] });

  const row = {
    title: v.title,
    body: v.body,
    link_label: v.link_label,
    link_url: v.link_url,
    starts_at: starts,
    ends_at: ends,
    status: fd.get("active") === "on" ? "active" : "inactive",
  };
  const id = fd.get("id") ? z.uuid().safeParse(fd.get("id")) : null;
  if (id && !id.success) return denied();
  const { error } = id?.success
    ? await admin.supabase.from("announcements").update(row).eq("id", id.data)
    : await admin.supabase.from("announcements").insert({ ...row, created_by: admin.userId });
  if (error) return dbError(error);
  updateTag("homepage");
  return ok(id ? "Anuncio actualizado." : "Anuncio creado.");
}

export async function deleteAnnouncement(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { error } = await admin.supabase.from("announcements").delete().eq("id", id.data);
  if (error) return dbError(error);
  updateTag("homepage");
  return ok("Anuncio borrado.");
}

const pct = z.coerce.number({ message: "Escribe un número." }).min(0, "Entre 0 y 100.").max(100, "Entre 0 y 100.");

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = z
    .object({
      default_currency: z.enum(CURRENCIES),
      support_email: z
        .string()
        .trim()
        .transform((v) => v || null)
        .pipe(z.email("Escribe un correo válido.").nullable()),
      default_commission_rate: pct,
      custom_class_commission_rate: pct,
      payout_threshold: z.coerce.number({ message: "Escribe un número." }).min(0).max(99_999_999),
    })
    .safeParse({
      default_currency: fd.get("default_currency"),
      support_email: fd.get("support_email") ?? "",
      default_commission_rate: fd.get("default_commission_rate"),
      custom_class_commission_rate: fd.get("custom_class_commission_rate"),
      payout_threshold: fd.get("payout_threshold"),
    });
  const modalities = {
    modality_recorded_enabled: fd.get("modality_recorded_enabled") === "on",
    modality_private_enabled: fd.get("modality_private_enabled") === "on",
    modality_group_enabled: fd.get("modality_group_enabled") === "on",
  };
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);

  const { error } = await admin.supabase
    .from("app_settings")
    .update({
      ...parsed.data,
      ...modalities,
      updated_at: new Date().toISOString(),
    })
    .eq("key", "main");
  if (error) return dbError(error);
  updateTag("settings");
  updateTag("modalities");
  refresh();
  return ok("Ajustes guardados.");
}

/* ───────── Secciones nuevas del inicio (tarjetas, formas de aprender, maestros, programas) ───────── */

/** Límite de caracteres por tipo de campo (la última parte del nombre). */
const LIMITS: Record<string, number> = {
  eyebrow: 40,
  title: 80,
  body: 300,
  name: 40,
  note: 90,
  points: 300,
  price: 30,
  per: 30,
  cta: 40,
  kicker: 40,
  href: 300,
  photo: 600,
};

/** Recorre la forma de los valores por defecto y lee cada campo del formulario (p. ej. plans.cards.1.price). */
function readShape(base: unknown, fd: FormData, path: string, errors: Record<string, string[]>): unknown {
  if (Array.isArray(base)) return base.map((item, i) => readShape(item, fd, `${path}.${i}`, errors));
  if (typeof base === "object" && base !== null) {
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, readShape(v, fd, path ? `${path}.${k}` : k, errors)]));
  }
  if (typeof base === "boolean") return fd.get(path) === "on";
  const value = String(fd.get(path) ?? "").replace(/\r\n/g, "\n").trim();
  const key = path.split(".").pop() ?? "";
  const max = LIMITS[key] ?? 120;
  if (value.length > max) errors[path] = [`Usa máximo ${max} caracteres.`];
  else if (key === "href" && !isAllowedLink(value)) errors[path] = ["Usa una ruta como /cursos o un enlace https://"];
  else if (key === "photo" && !isAllowedPhoto(value)) errors[path] = ["Sube la foto de nuevo."];
  else if (key === "mode" && !["recorded", "live", "none"].includes(value)) errors[path] = ["Elige una opción."];
  else if (key === "title" && !path.includes(".items.") && value.length < 2) errors[path] = ["Escribe un título."];
  return value;
}

export async function saveHomeSections(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const errors: Record<string, string[]> = {};
  const sections = readShape(SECTION_DEFAULTS, fd, "", errors) as HomeSections;
  if (Object.keys(errors).length) return invalid(errors);
  const { error } = await admin.supabase
    .from("homepage_configs")
    .update({ sections, updated_at: new Date().toISOString() })
    .eq("key", "main");
  if (error?.code === "42703" || error?.code === "PGRST204") {
    return { status: "error", message: "Falta activar la edición de estas secciones en la base de datos.", at: Date.now() };
  }
  if (error) return dbError(error);
  updateTag("homepage");
  return ok("Secciones actualizadas. Los cambios ya están en el sitio.");
}

const SITE_IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

/** Sube una foto para las tarjetas del inicio y devuelve su dirección pública. */
export async function uploadSiteImage(fd: FormData): Promise<{ url?: string; error?: string }> {
  const admin = await adminOrNull();
  if (!admin) return { error: "Tu sesión expiró o no tiene permisos de administrador." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Elige una imagen." };
  const ext = SITE_IMAGE_TYPES[file.type];
  if (!ext) return { error: "Usa una imagen JPG, PNG, WebP o AVIF." };
  if (file.size > 4 * 1024 * 1024) return { error: "La imagen pesa más de 4 MB. Redúcela e inténtalo de nuevo." };
  const path = `site/home-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error } = await admin.supabase.storage
    .from("course-media")
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) {
    console.error("[admin] subida de foto del inicio", error.message);
    return { error: "No se pudo subir la imagen. Inténtalo de nuevo." };
  }
  return { url: admin.supabase.storage.from("course-media").getPublicUrl(path).data.publicUrl };
}

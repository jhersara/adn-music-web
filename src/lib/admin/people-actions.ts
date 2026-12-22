"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import type { ActionState } from "./shared";

const uuid = z.uuid();

/* ---------- Inscripciones ---------- */

/** Inscribe a mano a un usuario existente (por correo). Útil para becas, pagos por fuera o cortesías. */
export async function enrollByEmail(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const courseId = uuid.safeParse(fd.get("course_id"));
  if (!courseId.success) return invalid({ course_id: ["Elige un curso."] });
  const email = z.email("Escribe un correo válido.").safeParse(String(fd.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return invalid({ email: ["Escribe un correo válido."] });

  const { data: users, error: findErr } = await admin.supabase.rpc("get_admin_users", { p_search: email.data, p_role: null });
  if (findErr) return dbError(findErr);
  const user = (users as { id: string; email: string; name: string }[]).find((u) => u.email.toLowerCase() === email.data);
  if (!user) return invalid({ email: ["No hay ninguna cuenta con ese correo. La persona debe registrarse primero."] });

  const { data: existing } = await admin.supabase
    .from("enrollments")
    .select("id,status")
    .eq("student_id", user.id)
    .eq("course_id", courseId.data)
    .maybeSingle();

  if (existing && existing.status !== "cancelled") {
    return { status: "error", message: `${user.name} ya está inscrito en este curso.`, at: Date.now() };
  }
  const { error } = existing
    ? await admin.supabase
        .from("enrollments")
        .update({ status: "active", enrolled_at: new Date().toISOString(), last_activity_at: new Date().toISOString() })
        .eq("id", existing.id)
    : await admin.supabase
        .from("enrollments")
        .insert({ student_id: user.id, course_id: courseId.data, status: "active", last_activity_at: new Date().toISOString() });
  if (error) return dbError(error);
  refresh();
  return ok(`${user.name} quedó inscrito.`);
}

export async function setEnrollmentStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["active", "completed", "paused", "cancelled"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return denied();
  const patch: Record<string, unknown> = { status: status.data };
  if (status.data === "completed") {
    patch.completed_at = new Date().toISOString();
    patch.progress_percent = 100;
  }
  if (status.data === "active") patch.completed_at = null;
  const { error } = await admin.supabase.from("enrollments").update(patch).eq("id", id.data);
  if (error) return dbError(error);
  refresh();
  return ok("Inscripción actualizada.");
}

/* ---------- Usuarios ---------- */

const userSchema = z.object({
  name: z.string().trim().min(2, "Usa entre 2 y 120 caracteres.").max(120, "Usa entre 2 y 120 caracteres."),
  role: z.enum(["student", "teacher", "admin"]),
  isActive: z.boolean(),
  specialty: z.string().trim().max(160).transform((v) => v || null),
  bio: z.string().trim().max(2000).transform((v) => v || null),
});

/** Usa la función update_admin_user de la base: impide quitarte tu propio rol y dejar la academia sin administradores. */
export async function updateUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const parsed = userSchema.safeParse({
    name: fd.get("name") ?? "",
    role: fd.get("role"),
    isActive: fd.get("isActive") === "on",
    specialty: fd.get("specialty") ?? "",
    bio: fd.get("bio") ?? "",
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const { error } = await admin.supabase.rpc("update_admin_user", { p_user_id: id.data, p_payload: parsed.data });
  if (error) return dbError(error);
  // Permiso para crear sus propios cursos: solo aplica a maestros; si deja de serlo, se le quita.
  const { error: permErr } = await admin.supabase.rpc("set_teacher_course_permission", {
    p_teacher_id: id.data,
    p_allowed: parsed.data.role === "teacher" && fd.get("canCreateCourses") === "on",
  });
  if (permErr) return dbError(permErr);
  updateTag("teachers");
  refresh();
  return ok("Usuario actualizado.");
}

export type UserDeletion = {
  blocked: string | null;
  enrollments: number;
  subscriptions: number;
  certificates: number;
  courses: number;
  reviews: number;
};

/** Qué se perdería al borrar la cuenta y si algo lo impide. */
export async function getUserDeletion(userId: string): Promise<UserDeletion | { error: string }> {
  const admin = await adminOrNull();
  const id = uuid.safeParse(userId);
  if (!admin || !id.success) return { error: denied().message! };
  const { data, error } = await admin.supabase.rpc("get_admin_user_deletion", { p_user_id: id.data });
  if (error) return { error: dbError(error, "No se pudo revisar la cuenta. Inténtalo de nuevo.").message! };
  return data as UserDeletion;
}

/** Borra la cuenta y sus datos. La base impide borrarse a uno mismo y a quien tenga pagos o nómina registrados. */
export async function deleteUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "BORRAR") return invalid({ confirm: ["Escribe BORRAR para confirmar."] });
  const { data, error } = await admin.supabase.rpc("delete_admin_user", { p_user_id: id.data });
  if (error?.code === "23503") {
    return { status: "error", message: "Esta cuenta tiene datos ligados que no se pueden borrar. Puedes desactivarla.", at: Date.now() };
  }
  if (error) return dbError(error, "No se pudo borrar la cuenta. Inténtalo de nuevo.");

  const { name, files } = data as { name: string; files: { bucket: string; name: string }[] };
  const byBucket = new Map<string, string[]>();
  for (const f of files) byBucket.set(f.bucket, [...(byBucket.get(f.bucket) ?? []), f.name]);
  // La cuenta ya no existe: si un archivo falla, queda anotado para retirarlo a mano.
  await Promise.all(
    [...byBucket].map(async ([bucket, names]) => {
      const { data: removed, error: fileErr } = await admin.supabase.storage.from(bucket).remove(names);
      if (fileErr || removed.length < names.length) console.error("[admin] archivos sin borrar", bucket, id.data, fileErr?.message);
    }),
  );
  updateTag("teachers");
  updateTag("courses");
  refresh();
  return ok(`La cuenta de ${name} se borró.`);
}

/* ---------- Reseñas ---------- */

export async function moderateReview(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["pending", "approved", "rejected"]).safeParse(fd.get("status"));
  const stars = z.coerce.number().int().min(1).max(5).safeParse(fd.get("stars"));
  if (!id.success || !status.success || !stars.success) return denied();
  const { error } = await admin.supabase.rpc("moderate_review", {
    p_review_id: id.data,
    p_status: status.data,
    p_stars: stars.data,
    p_comment: String(fd.get("comment") ?? ""),
  });
  if (error) return dbError(error);
  updateTag("teachers");
  refresh();
  return ok(status.data === "approved" ? "Reseña aprobada y publicada." : status.data === "rejected" ? "Reseña rechazada." : "Reseña en revisión.");
}

/* ---------- Descuentos ---------- */

export async function saveDiscount(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const rawId = String(fd.get("id") ?? "");
  const id = rawId ? uuid.safeParse(rawId) : null;
  if (id && !id.success) return denied();

  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) return invalid({ code: ["Usa de 3 a 40 letras, números, guiones o guion bajo, sin espacios."] });
  const type = fd.get("type") === "fixed" ? "fixed" : "percentage";
  const value = Number(String(fd.get("value") ?? "").replace(",", "."));
  if (!Number.isFinite(value) || value <= 0 || (type === "percentage" && value > 100)) {
    return invalid({ value: [type === "percentage" ? "Escribe un porcentaje entre 1 y 100." : "Escribe un valor mayor que cero."] });
  }
  const toDate = (k: string, end: boolean) => {
    const v = String(fd.get(k) ?? "");
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T${end ? "23:59:59" : "00:00:00"}-05:00`).toISOString() : "";
  };

  const payload = {
    code,
    type,
    value: String(value),
    currency: String(fd.get("currency") ?? "COP"),
    maxUses: String(fd.get("maxUses") ?? ""),
    maxUsesPerUser: String(fd.get("maxUsesPerUser") || "1"),
    validFrom: toDate("validFrom", false),
    validUntil: toDate("validUntil", true),
    status: fd.get("active") === "on" ? "active" : "inactive",
    courseIds: fd.getAll("courseIds").map(String).filter((v) => uuid.safeParse(v).success),
  };
  const { error } = await admin.supabase.rpc("save_admin_discount", { p_discount_id: id?.success ? id.data : null, p_payload: payload });
  if (error) return dbError(error);
  refresh();
  return ok(id ? "Código actualizado." : `Código ${code} creado.`);
}

export async function setDiscountStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["active", "inactive"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return denied();
  const { error } = await admin.supabase.rpc("save_admin_discount", { p_discount_id: id.data, p_payload: { status: status.data } });
  if (error) return dbError(error);
  refresh();
  return ok(status.data === "active" ? "Código activado." : "Código pausado.");
}

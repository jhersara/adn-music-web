"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import type { ActionState } from "./shared";

const uuid = z.uuid();

/* ---------- Programas especiales ---------- */

export async function updateProgramRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = z
    .object({
      id: uuid,
      status: z.enum(["pending", "in_review", "contacted", "approved", "rejected"]),
      admin_notes: z.string().trim().max(1000, "Máximo 1000 caracteres."),
    })
    .safeParse({ id: fd.get("id"), status: fd.get("status"), admin_notes: fd.get("admin_notes") ?? "" });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const { error } = await admin.supabase
    .from("special_program_requests")
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.admin_notes || null,
      reviewed_by: admin.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id);
  if (error) return dbError(error);
  refresh();
  return ok("Solicitud actualizada.");
}

/* ---------- Certificados ---------- */

export async function revokeCertificate(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 500);
  const { error } = await admin.supabase.rpc("revoke_certificate", { p_certificate_id: id.data, p_reason: reason || null });
  if (error) return dbError(error);
  refresh();
  return ok("Certificado revocado.");
}

export async function reissueCertificate(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { error } = await admin.supabase.rpc("reissue_certificate", { p_certificate_id: id.data });
  if (error) return dbError(error);
  refresh();
  return ok("Certificado emitido de nuevo.");
}

/** Emite el certificado de una inscripción terminada que aún no lo tiene. */
export async function issueCertificate(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("enrollment_id"));
  if (!id.success) return denied();
  const { data: e } = await admin.supabase
    .from("enrollments")
    .select("id,student_id,course_id,status,progress_percent")
    .eq("id", id.data)
    .maybeSingle();
  if (!e) return { status: "error", message: "Inscripción no encontrada.", at: Date.now() };
  if (e.status !== "completed" || e.progress_percent < 100) {
    return { status: "error", message: "El estudiante aún no ha terminado el curso.", at: Date.now() };
  }
  const year = new Date().getFullYear();
  const number = `ADN-${year}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const { error } = await admin.supabase.from("certificates").insert({
    enrollment_id: e.id,
    student_id: e.student_id,
    course_id: e.course_id,
    certificate_number: number,
    status: "issued",
  });
  if (error) return dbError(error);
  refresh();
  return ok(`Certificado ${number} emitido.`);
}

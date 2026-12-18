"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import type { ActionState } from "./shared";

const uuid = z.uuid();
/** Vacío = usar la comisión general de Ajustes. */
const rate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(",", "."))))
  .pipe(z.number({ message: "Escribe un número." }).min(0, "Mínimo 0.").max(100, "Máximo 100.").nullable());

/** Aprueba un curso de maestro (sale en el catálogo) o se lo devuelve con notas. */
export async function reviewTeacherCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const decision = z.enum(["approve", "changes"]).safeParse(fd.get("decision"));
  if (!id.success || !decision.success) return denied();
  const notes = String(fd.get("notes") ?? "").trim();
  if (notes.length > 4000) return invalid({ notes: ["Usa máximo 4000 caracteres."] });
  if (decision.data === "changes" && !notes) return invalid({ notes: ["Escribe qué debe cambiar el maestro."] });
  const r = rate.safeParse(String(fd.get("commission_rate") ?? ""));
  if (!r.success) return invalid({ commission_rate: [r.error.issues[0]?.message ?? "Revisa el porcentaje."] });

  const { error } = await admin.supabase.rpc("review_teacher_course", {
    p_course_id: id.data,
    p_decision: decision.data,
    p_notes: notes || null,
    p_commission_rate: r.data,
  });
  if (error) return dbError(error, "No se pudo guardar la revisión.");
  updateTag("courses");
  return ok(decision.data === "approve" ? "¡Curso aprobado! Ya está en el catálogo." : "Listo. Le devolvimos el curso al maestro con tus notas.");
}

/** Cambia la comisión de un curso de maestro ya aprobado (vacío = la general). Aplica a las ventas nuevas. */
export async function setCourseCommission(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const r = rate.safeParse(String(fd.get("commission_rate") ?? ""));
  if (!r.success) return invalid({ commission_rate: [r.error.issues[0]?.message ?? "Revisa el porcentaje."] });
  const { error } = await admin.supabase.from("courses").update({ commission_rate: r.data }).eq("id", id.data).eq("ownership", "teacher");
  if (error) return dbError(error);
  updateTag("courses");
  return ok("Comisión guardada. Aplica a las ventas nuevas.");
}

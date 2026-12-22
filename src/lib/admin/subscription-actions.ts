"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, ok } from "./errors";
import type { ActionState } from "./shared";

/** Abre el grupo (y programa el primer cobro de quienes apartaron cupo) o vuelve a dejarlo en espera para nuevos estudiantes. */
export async function setGroupOpen(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  const id = z.uuid().safeParse(fd.get("id"));
  if (!admin || !id.success) return denied();
  const open = fd.get("open") === "true";
  const { data, error } = await admin.supabase.rpc("set_course_group_open", { p_course_id: id.data, p_open: open });
  if (error) return dbError(error);
  updateTag("courses");
  refresh();
  return ok(open ? `Grupo abierto. Avisamos a ${data} estudiantes; el primer cobro es mañana.` : "Los nuevos estudiantes apartan cupo hasta que abras otro grupo.");
}

export async function setGroupMinimum(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  const id = z.uuid().safeParse(fd.get("id"));
  if (!admin || !id.success) return denied();
  const min = z.coerce.number().int().min(1).max(100).safeParse(fd.get("min"));
  if (!min.success) return { status: "error", message: "Escribe un número entre 1 y 100.", at: Date.now() };
  const { error } = await admin.supabase.from("courses").update({ group_min_students: min.data }).eq("id", id.data);
  if (error) return dbError(error);
  refresh();
  return ok("Mínimo del grupo actualizado.");
}

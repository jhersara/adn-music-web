"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import { CURRENCIES, type ActionState } from "./shared";

const uuid = z.uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige una fecha.");
const amount = z
  .string()
  .transform((v) => Number(v.replace(/\./g, "").replace(",", ".")))
  .pipe(z.number({ error: "Escribe un número." }).min(0, "No puede ser negativo.").max(99_999_999, "Es demasiado alto."));

/* ---------- Contratos ---------- */

const contractSchema = z
  .object({
    id: z.union([uuid, z.literal("")]),
    teacher_id: z.union([uuid, z.literal("")]),
    type: z.enum(["per_class", "monthly"]),
    amount: amount.refine((n) => n >= 0.01, "Escribe el valor acordado."),
    currency: z.enum(CURRENCIES),
    status: z.enum(["active", "inactive", "terminated"]),
    start_date: day,
    end_date: z.union([day, z.literal("")]),
    notes: z.string().trim().max(2000, "Máximo 2000 caracteres."),
  })
  .refine((d) => d.id || d.teacher_id, { path: ["teacher_id"], message: "Elige un maestro." })
  .refine((d) => !d.end_date || d.end_date >= d.start_date, { path: ["end_date"], message: "Debe ser después del inicio." });

export async function saveContract(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = contractSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const { error } = await admin.supabase.rpc("save_admin_teacher_contract", {
    p_contract_id: d.id || null,
    p_teacher_id: d.teacher_id || null,
    p_type: d.type,
    p_amount: d.amount,
    p_currency: d.currency,
    p_status: d.status,
    p_start_date: d.start_date,
    p_end_date: d.end_date || null,
    p_notes: d.notes || null,
  });
  if (error) return dbError(error);
  refresh();
  return ok(d.id ? "Contrato actualizado." : "Contrato creado.");
}

export async function deactivateContract(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { error } = await admin.supabase.rpc("deactivate_admin_teacher_contract", { p_contract_id: id.data });
  if (error) return dbError(error);
  refresh();
  return ok("Contrato desactivado.");
}

/* ---------- Clases dictadas (evidencias) ---------- */

export async function reviewClassLog(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["approved", "rejected"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return denied();
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 1000);
  if (status.data === "rejected" && !reason) {
    return { status: "error", message: "Escribe el motivo del rechazo.", at: Date.now() };
  }
  const { error } = await admin.supabase.rpc("review_admin_teacher_class_log", {
    p_log_id: id.data,
    p_status: status.data,
    p_rejection_reason: reason || null,
  });
  if (error) return dbError(error);
  refresh();
  return ok(status.data === "approved" ? "Clase aprobada." : "Clase rechazada.");
}

/* ---------- Nómina ---------- */

const payrollSchema = z
  .object({
    teacher_id: uuid.or(z.literal("")).refine(Boolean, "Elige un maestro."),
    period_start: day,
    period_end: day,
    deductions: z.union([z.literal(""), amount]),
    notes: z.string().trim().max(2000, "Máximo 2000 caracteres."),
  })
  .refine((d) => d.period_end >= d.period_start, { path: ["period_end"], message: "Debe ser después del inicio." });

export async function generatePayroll(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = payrollSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const { error } = await admin.supabase.rpc("generate_admin_teacher_payroll", {
    p_teacher_id: d.teacher_id,
    p_period_start: d.period_start,
    p_period_end: d.period_end,
    p_deductions: d.deductions === "" ? 0 : d.deductions,
    p_notes: d.notes || null,
  });
  if (error) return dbError(error);
  refresh();
  return ok("Borrador de nómina generado con las clases aprobadas y el contrato vigente.");
}

export async function setPayrollStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["draft", "review", "approved", "paid", "cancelled"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return denied();
  const { error } = await admin.supabase.rpc("change_admin_teacher_payroll_status", {
    p_payroll_id: id.data,
    p_status: status.data,
  });
  if (error) return dbError(error);
  refresh();
  return ok("Nómina actualizada.");
}

/* ---------- Métodos de pago ---------- */

export async function reviewPaymentMethod(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["verified", "rejected", "pending"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return denied();
  const notes = String(fd.get("notes") ?? "").trim().slice(0, 500);
  const { error } = await admin.supabase.rpc("review_admin_teacher_payment_method", {
    p_method_id: id.data,
    p_verification_status: status.data,
    p_verification_notes: notes || null,
  });
  if (error) return dbError(error);
  refresh();
  return ok("Método de pago actualizado.");
}

/* ---------- Pagos por ventas de cursos propios ---------- */

const payoutSchema = z.object({
  teacher_id: uuid,
  amount: amount.refine((n) => n >= 0.01, "Escribe cuánto le pagaste."),
  method: z.enum(["nequi", "bank_transfer", "cash", "other"], { error: "Elige cómo le pagaste." }),
  reference: z.string().trim().max(120, "Máximo 120 caracteres."),
  notes: z.string().trim().max(500, "Máximo 500 caracteres."),
});

/** Registra lo que la academia le pagó a un maestro de su saldo por ventas. Lo resta de «Por pagar» y le avisa. */
export async function registerPayout(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = payoutSchema.safeParse({
    teacher_id: fd.get("teacher_id"),
    amount: String(fd.get("amount") ?? ""),
    method: fd.get("method"),
    reference: String(fd.get("reference") ?? ""),
    notes: String(fd.get("notes") ?? ""),
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const { error } = await admin.supabase.rpc("register_teacher_payout", {
    p_teacher_id: d.teacher_id,
    p_amount: d.amount,
    p_method: d.method,
    p_reference: d.reference || null,
    p_notes: d.notes || null,
  });
  if (error) return dbError(error, "No se pudo registrar el pago.");
  refresh();
  return ok("Pago registrado. Le avisamos al maestro.");
}

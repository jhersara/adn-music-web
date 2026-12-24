"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { PanelState } from "@/lib/panel-actions";

const done = (ok: boolean, message: string): PanelState => ({ ok, message, at: Date.now() });
const uuid = z.uuid();

/** La base revisa en cada función que la clase, el curso o el estudiante sean de este maestro; aquí solo validamos la forma. */
async function call(fn: string, args: Record<string, unknown>, okMessage: string): Promise<PanelState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return done(false, error.message || "No pudimos guardar. Intenta de nuevo.");
  refresh();
  return done(true, okMessage);
}

export async function addGrade(_: PanelState, fd: FormData): Promise<PanelState> {
  const p = z
    .object({
      enrollmentId: uuid,
      title: z.string().trim().min(2, "Escribe qué estás calificando.").max(160),
      score: z.coerce.number().min(0, "La nota no puede ser negativa."),
      maxScore: z.coerce.number().positive().max(1000),
      notes: z.string().trim().max(2000).optional(),
    })
    .refine((v) => v.score <= v.maxScore, { message: "La nota no puede pasar del máximo." })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return done(false, p.error.issues[0]?.message ?? "Revisa la nota.");
  return call(
    "create_teacher_grade",
    { p_enrollment_id: p.data.enrollmentId, p_title: p.data.title, p_score: p.data.score, p_max_score: p.data.maxScore, p_notes: p.data.notes || null },
    "Nota guardada.",
  );
}

export async function approveCertificate(
  _: PanelState,
  fd: FormData,
): Promise<PanelState> {
  const id = uuid.safeParse(fd.get("enrollmentId"));
  if (!id.success) return done(false, "Matrícula no válida.");
  const note = String(fd.get("note") ?? "").trim();
  if (note.length > 1000)
    return done(false, "La explicación es muy larga (máximo 1000 letras).");
  return call(
    "complete_teacher_enrollment",
    { p_enrollment_id: id.data, p_note: note || null },
    "Certificado aprobado. El estudiante ya recibió el aviso.",
  );
}

/** Módulos en orden, o cada módulo cuando el maestro lo abra. */
export async function setCourseAccess(
  _: PanelState,
  fd: FormData,
): Promise<PanelState> {
  const id = uuid.safeParse(fd.get("courseId"));
  const mode = z.enum(["order", "teacher"]).safeParse(fd.get("mode"));
  if (!id.success || !mode.success) return done(false, "Curso no válido.");
  return call(
    "set_course_access",
    { p_course_id: id.data, p_teacher_opens: mode.data === "teacher" },
    mode.data === "teacher"
      ? "Listo: cada módulo se abre cuando tú lo decidas."
      : "Listo: los módulos se abren en orden.",
  );
}

/** Abre o cierra un módulo para todo el curso, o solo para un estudiante. */
export async function setModuleOpen(
  _: PanelState,
  fd: FormData,
): Promise<PanelState> {
  const p = z
    .object({
      moduleId: uuid,
      open: z.enum(["1", "0"]),
      enrollmentId: uuid.optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return done(false, "Módulo no válido.");
  const open = p.data.open === "1";
  return call(
    "set_module_open",
    {
      p_module_id: p.data.moduleId,
      p_open: open,
      p_enrollment_id: p.data.enrollmentId ?? null,
    },
    open
      ? "Módulo abierto. Ya avisamos a tus estudiantes."
      : "Módulo cerrado.",
  );
}

const attendanceSchema = z
  .array(z.object({ studentId: uuid, status: z.enum(["present", "absent", "late", "excused"]), notes: z.string().max(3000).optional() }))
  .min(1, "Marca al menos un estudiante.")
  .max(500);

export async function saveAttendance(_: PanelState, fd: FormData): Promise<PanelState> {
  const sessionId = uuid.safeParse(fd.get("sessionId"));
  if (!sessionId.success) return done(false, "Clase no válida.");
  let records: unknown;
  try {
    records = JSON.parse(String(fd.get("records") ?? "[]"));
  } catch {
    return done(false, "La lista no tiene un formato válido.");
  }
  const parsed = attendanceSchema.safeParse(records);
  if (!parsed.success) return done(false, parsed.error.issues[0]?.message ?? "Revisa la asistencia.");
  return call("save_session_attendance", { p_session_id: sessionId.data, p_records: parsed.data }, "Asistencia guardada.");
}

export async function submitClassLog(_: PanelState, fd: FormData): Promise<PanelState> {
  const p = z
    .object({
      sessionId: uuid,
      evidencePath: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}$/i, "Sube primero el archivo de evidencia."),
      evidenceType: z.enum(["image", "pdf", "audio", "video", "document"]),
      notes: z.string().trim().max(2000).optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return done(false, p.error.issues[0]?.message ?? "Revisa la evidencia.");
  return call(
    "submit_teacher_class_log",
    { p_session_id: p.data.sessionId, p_evidence_path: p.data.evidencePath, p_evidence_type: p.data.evidenceType, p_notes: p.data.notes || null },
    "Evidencia enviada. La academia la revisará para tu pago.",
  );
}

export async function savePaymentMethod(_: PanelState, fd: FormData): Promise<PanelState> {
  const p = z
    .object({
      type: z.enum(["nequi", "bank_account", "other"]),
      providerName: z.string().trim().max(120).optional(),
      holderName: z.string().trim().min(2, "Escribe el nombre del titular.").max(160),
      account: z.string().trim().min(4, "Escribe el número de cuenta o celular.").max(160),
    })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return done(false, p.error.issues[0]?.message ?? "Revisa los datos.");
  return call(
    "save_teacher_payment_method",
    { p_type: p.data.type, p_provider_name: p.data.providerName || null, p_holder_name: p.data.holderName, p_account_identifier: p.data.account },
    "Método de pago guardado. La academia lo verificará antes del próximo pago.",
  );
}

/* ---------- Tareas y calendario ----------
 * Aquí sí escribimos tablas directamente: la base (RLS) solo deja tocar filas de cursos o clases
 * de este maestro, y además lo comprobamos antes para devolver un mensaje claro. */

/** "2026-12-20T18:30" (hora Colombia, sin horario de verano) → ISO en UTC. */
const bogota = (local: string) => new Date(`${local}:00-05:00`).toISOString();
const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Elige fecha y hora.");

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

/** El curso existe y lo dicta este maestro. */
async function ownsCourse(ctx: NonNullable<Awaited<ReturnType<typeof me>>>, courseId: string) {
  const { data } = await ctx.supabase.from("courses").select("id").eq("id", courseId).eq("teacher_id", ctx.userId).maybeSingle();
  return Boolean(data);
}

const SUBMISSION_TYPES = ["voice", "audio", "video", "sheet_music", "document", "text", "exercise"] as const;

const assignmentSchema = z.object({
  courseId: uuid,
  moduleId: z.union([uuid, z.literal("")]),
  title: z.string().trim().min(2, "El título necesita al menos 2 caracteres.").max(160),
  instructions: z.string().trim().max(10000).transform((v) => v || null),
  submissionType: z.enum(SUBMISSION_TYPES, { message: "Elige cómo entregan la tarea." }),
  dueAt: z.union([localDateTime, z.literal("")]),
  maxScore: z.coerce.number({ message: "Escribe la nota máxima." }).min(1, "La nota máxima debe ser al menos 1.").max(1000),
  status: z.enum(["draft", "published"]),
});

export async function saveAssignment(_: PanelState, fd: FormData): Promise<PanelState> {
  const p = assignmentSchema.safeParse({
    courseId: fd.get("courseId"),
    moduleId: fd.get("moduleId") ?? "",
    title: fd.get("title") ?? "",
    instructions: fd.get("instructions") ?? "",
    submissionType: fd.get("submissionType"),
    dueAt: fd.get("dueAt") ?? "",
    maxScore: fd.get("maxScore") || "5",
    status: fd.get("publish") === "on" ? "published" : "draft",
  });
  if (!p.success) return done(false, p.error.issues[0]?.message ?? "Revisa la tarea.");
  const ctx = await me();
  if (!ctx) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");
  if (!(await ownsCourse(ctx, p.data.courseId))) return done(false, "Ese curso no es tuyo.");
  if (p.data.moduleId) {
    const { data: mod } = await ctx.supabase
      .from("course_modules")
      .select("id")
      .eq("id", p.data.moduleId)
      .eq("course_id", p.data.courseId)
      .maybeSingle();
    if (!mod) return done(false, "Ese módulo no es de este curso.");
  }

  const values = {
    module_id: p.data.moduleId || null,
    title: p.data.title,
    instructions: p.data.instructions,
    submission_type: p.data.submissionType,
    due_at: p.data.dueAt ? bogota(p.data.dueAt) : null,
    max_score: p.data.maxScore,
  };
  const id = fd.get("id") ? uuid.safeParse(fd.get("id")) : null;
  if (id && !id.success) return done(false, "Tarea no válida.");

  if (id?.success) {
    const { data, error } = await ctx.supabase.from("assignments").update(values).eq("id", id.data).eq("course_id", p.data.courseId).select("id");
    if (error) return done(false, "No pudimos guardar la tarea. Intenta de nuevo.");
    if (!data?.length) return done(false, "Esa tarea no es tuya.");
    refresh();
    return done(true, "Tarea actualizada.");
  }
  const { error } = await ctx.supabase
    .from("assignments")
    .insert({ ...values, course_id: p.data.courseId, teacher_id: ctx.userId, status: p.data.status });
  if (error) return done(false, "No pudimos crear la tarea. Intenta de nuevo.");
  refresh();
  return done(true, p.data.status === "published" ? "Tarea publicada para tus estudiantes." : "Tarea guardada como borrador.");
}

export async function setAssignmentStatus(_: PanelState, fd: FormData): Promise<PanelState> {
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["draft", "published", "closed"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return done(false, "Tarea no válida.");
  const ctx = await me();
  if (!ctx) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");
  const { data, error } = await ctx.supabase.from("assignments").update({ status: status.data }).eq("id", id.data).select("id");
  if (error || !data?.length) return done(false, "No pudimos cambiar la tarea.");
  refresh();
  return done(true, status.data === "published" ? "Tarea publicada." : status.data === "closed" ? "Tarea cerrada: ya no recibe entregas." : "Tarea pasada a borrador.");
}

export async function reviewSubmission(_: PanelState, fd: FormData): Promise<PanelState> {
  const p = z
    .object({
      submissionId: uuid,
      score: z.coerce.number({ message: "Escribe la nota." }).min(0, "La nota no puede ser negativa."),
      feedback: z.string().trim().max(10000).optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return done(false, p.error.issues[0]?.message ?? "Revisa la calificación.");
  // La función revisa que la nota no pase del máximo y guarda la nota también en el boletín del estudiante.
  return call(
    "review_assignment_submission",
    { p_submission_id: p.data.submissionId, p_score: p.data.score, p_feedback: p.data.feedback || null, p_rubric_scores: [] },
    "Entrega calificada. La nota ya aparece en su boletín.",
  );
}

const sessionSchema = z.object({
  courseId: uuid,
  studentId: z.union([uuid, z.literal("")]),
  title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(160),
  description: z.string().trim().max(2000).transform((v) => v || null),
  startsAt: localDateTime,
  duration: z.coerce.number().int().min(15, "Mínimo 15 minutos.").max(480, "Máximo 8 horas."),
  meetingUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https:\/\/\S+$/.test(v), "El enlace debe empezar por https://")
    .transform((v) => v || null),
  location: z.string().trim().max(200).transform((v) => v || null),
});

const nowMs = () => Date.now();

export async function saveSession(_: PanelState, fd: FormData): Promise<PanelState> {
  const p = sessionSchema.safeParse({
    courseId: fd.get("courseId"),
    studentId: fd.get("studentId") ?? "",
    title: fd.get("title") ?? "",
    description: fd.get("description") ?? "",
    startsAt: fd.get("startsAt") ?? "",
    duration: fd.get("duration") || "60",
    meetingUrl: fd.get("meetingUrl") ?? "",
    location: fd.get("location") ?? "",
  });
  if (!p.success) return done(false, p.error.issues[0]?.message ?? "Revisa la clase.");
  const ctx = await me();
  if (!ctx) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");
  const v = p.data;
  if (!(await ownsCourse(ctx, v.courseId))) return done(false, "Ese curso no es tuyo.");

  const id = fd.get("id") ? uuid.safeParse(fd.get("id")) : null;
  if (id && !id.success) return done(false, "Clase no válida.");

  const starts = new Date(bogota(v.startsAt));
  const ends = new Date(starts.getTime() + v.duration * 60_000);
  if (!id && starts.getTime() < nowMs() - 5 * 60_000) return done(false, "La clase debe ser en el futuro.");

  if (v.studentId) {
    const { data: enr } = await ctx.supabase
      .from("enrollments")
      .select("id")
      .eq("course_id", v.courseId)
      .eq("student_id", v.studentId)
      .eq("status", "active")
      .maybeSingle();
    if (!enr) return done(false, "Ese estudiante no está activo en el curso.");
  }

  // Evita que el maestro quede con dos clases a la misma hora.
  let clash = ctx.supabase
    .from("class_sessions")
    .select("title")
    .eq("teacher_id", ctx.userId)
    .neq("status", "cancelled")
    .lt("starts_at", ends.toISOString())
    .gt("ends_at", starts.toISOString())
    .limit(1);
  if (id?.success) clash = clash.neq("id", id.data);
  const { data: overlap } = await clash;
  if (overlap?.length) return done(false, `Ya tienes otra clase a esa hora: «${overlap[0].title}».`);

  const values = {
    course_id: v.courseId,
    student_id: v.studentId || null,
    teacher_id: ctx.userId,
    title: v.title,
    description: v.description,
    starts_at: starts.toISOString(),
    ends_at: ends.toISOString(),
    meeting_url: v.meetingUrl,
    location: v.location,
  };

  if (id?.success) {
    const { data, error } = await ctx.supabase
      .from("class_sessions")
      .update(values)
      .eq("id", id.data)
      .eq("teacher_id", ctx.userId)
      .eq("status", "scheduled")
      .select("id");
    if (error) return done(false, "No pudimos guardar la clase. Intenta de nuevo.");
    if (!data?.length) return done(false, "Solo puedes editar tus clases programadas.");
    refresh();
    return done(true, "Clase actualizada.");
  }
  const { error } = await ctx.supabase.from("class_sessions").insert({ ...values, status: "scheduled" });
  if (error) return done(false, "No pudimos programar la clase. Intenta de nuevo.");
  refresh();
  return done(true, "Clase programada. Tus estudiantes ya la ven en su panel.");
}

/** Marcar una clase como dada (después de empezar) o cancelarla (antes de darla). */
export async function setSessionStatus(_: PanelState, fd: FormData): Promise<PanelState> {
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["completed", "cancelled"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return done(false, "Clase no válida.");
  const ctx = await me();
  if (!ctx) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");
  const { data: s } = await ctx.supabase.from("class_sessions").select("starts_at,status").eq("id", id.data).eq("teacher_id", ctx.userId).maybeSingle();
  if (!s) return done(false, "Esa clase no es tuya.");
  if (s.status !== "scheduled") return done(false, "Esta clase ya fue cerrada.");
  if (status.data === "completed" && new Date(s.starts_at).getTime() > nowMs()) return done(false, "Solo puedes marcarla como dada cuando ya empezó.");
  const { error } = await ctx.supabase.from("class_sessions").update({ status: status.data }).eq("id", id.data).eq("teacher_id", ctx.userId);
  if (error) return done(false, "No pudimos cambiar la clase.");
  refresh();
  return done(true, status.data === "completed" ? "Clase marcada como dada. Toma la asistencia y luego reporta la evidencia en Clases." : "Clase cancelada.");
}

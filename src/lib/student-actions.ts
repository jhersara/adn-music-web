"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { PanelState } from "@/lib/panel-actions";

const done = (ok: boolean, message: string): PanelState => ({
  ok,
  message,
  at: Date.now(),
});
const uuid = z.uuid();

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

/** Marca una lección como vista (100 %) o la devuelve a pendiente (0 %). La base revisa la matrícula y emite el certificado al llegar al 100 % del curso. */
export async function setLessonDone(
  _: PanelState,
  fd: FormData,
): Promise<PanelState> {
  const lessonId = uuid.safeParse(fd.get("lessonId"));
  if (!lessonId.success) return done(false, "Lección no válida.");
  const finished = fd.get("done") === "1";
  const ctx = await me();
  if (!ctx) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");
  const { data, error } = await ctx.supabase.rpc("save_lesson_progress", {
    p_lesson_id: lessonId.data,
    p_progress_percent: finished ? 100 : 0,
    p_notes: null,
  });
  if (error)
    return done(false, error.message || "No pudimos guardar tu avance.");
  refresh();
  const courseDone =
    (data as { enrollment?: { progress_percent?: number } } | null)?.enrollment
      ?.progress_percent === 100;
  if (finished && courseDone)
    return done(
      true,
      "¡Terminaste el curso! Tu certificado ya está en tu panel.",
    );
  return done(
    true,
    finished ? "Lección completada." : "Lección marcada como pendiente.",
  );
}

const BUCKET = "assignment-submissions";

/** Entrega (o vuelve a entregar) una tarea: texto, archivo ya subido al almacenamiento, o ambos. */
export async function submitAssignment(
  _: PanelState,
  fd: FormData,
): Promise<PanelState> {
  const ctx = await me();
  if (!ctx) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");
  const assignmentId = uuid.safeParse(fd.get("assignmentId"));
  if (!assignmentId.success) return done(false, "Tarea no válida.");
  const keyPattern = new RegExp(
    `^${ctx.userId}/${assignmentId.data}/[A-Za-z0-9._-]{1,200}$`,
  );
  const p = z
    .object({
      content: z
        .string()
        .trim()
        .max(20000, "El texto es muy largo (máximo 20.000 caracteres).")
        .transform((v) => v || null),
      fileKey: z
        .union([z.string().regex(keyPattern), z.literal("")])
        .transform((v) => v || null),
      mimeType: z
        .string()
        .max(120)
        .transform((v) => v || null),
      size: z.coerce
        .number()
        .int()
        .min(0)
        .max(100 * 1024 * 1024)
        .optional(),
    })
    .safeParse({
      content: fd.get("content") ?? "",
      fileKey: fd.get("fileKey") ?? "",
      mimeType: fd.get("mimeType") ?? "",
      size: fd.get("size") || undefined,
    });
  if (!p.success)
    return done(false, p.error.issues[0]?.message ?? "Revisa tu entrega.");
  const { data: before } = await ctx.supabase
    .from("assignment_submissions")
    .select("status,file_key,mime_type,size_bytes")
    .eq("assignment_id", assignmentId.data)
    .eq("student_id", ctx.userId)
    .maybeSingle<{
      status: string;
      file_key: string | null;
      mime_type: string | null;
      size_bytes: number | null;
    }>();
  if (before?.status === "reviewed")
    return done(
      false,
      "Esta tarea ya fue calificada. Si necesitas corregirla, habla con tu maestro.",
    );

  // Sin archivo nuevo, se conserva el que ya estaba (salvo que el estudiante pida quitarlo).
  const keep =
    !p.data.fileKey && before?.file_key && fd.get("removeFile") !== "1";
  const file = keep
    ? { key: before.file_key, mime: before.mime_type, size: before.size_bytes }
    : {
        key: p.data.fileKey,
        mime: p.data.fileKey ? p.data.mimeType : null,
        size: p.data.fileKey ? (p.data.size ?? null) : null,
      };
  if (!p.data.content && !file.key)
    return done(false, "Escribe tu respuesta o adjunta un archivo.");

  const { error } = await ctx.supabase.rpc("submit_assignment", {
    p_assignment_id: assignmentId.data,
    p_content: p.data.content,
    p_file_url: null,
    p_file_key: file.key,
    p_mime_type: file.mime,
    p_size_bytes: file.size,
  });
  if (error)
    return done(
      false,
      error.message || "No pudimos enviar tu tarea. Intenta de nuevo.",
    );

  // El archivo anterior ya no se usa: se borra para no ocupar espacio.
  if (
    before?.file_key &&
    before.file_key !== file.key &&
    before.file_key.startsWith(`${ctx.userId}/`)
  ) {
    await ctx.supabase.storage.from(BUCKET).remove([before.file_key]);
  }
  refresh();
  return done(
    true,
    before
      ? "Entrega actualizada. Tu maestro la verá para calificar."
      : "¡Tarea enviada! Tu maestro la verá para calificar.",
  );
}

export type QuizResult = {
  score: number;
  correct: number;
  total: number;
  passed: boolean;
};
export type QuizState = (PanelState & { result?: QuizResult }) | null;

/** Envía las respuestas del cuestionario de un módulo. La base las califica, guarda el intento y la nota. */
export async function submitQuiz(
  _: QuizState,
  fd: FormData,
): Promise<QuizState> {
  const moduleId = uuid.safeParse(fd.get("moduleId"));
  if (!moduleId.success) return done(false, "Cuestionario no válido.");
  const answers: Record<string, string> = {};
  for (const [key, value] of fd.entries()) {
    const m = /^q_([A-Za-z0-9_-]{1,40})$/.exec(key);
    if (m && typeof value === "string" && value.length <= 100)
      answers[m[1]] = value;
  }
  if (Object.keys(answers).length === 0 || Object.keys(answers).length > 50)
    return done(false, "Responde las preguntas antes de enviar.");
  const ctx = await me();
  if (!ctx) return done(false, "Tu sesión terminó. Vuelve a iniciar sesión.");
  const { data, error } = await ctx.supabase.rpc("submit_module_quiz", {
    p_module_id: moduleId.data,
    p_answers: answers,
  });
  if (error)
    return done(
      false,
      error.message || "No pudimos enviar tus respuestas. Inténtalo de nuevo.",
    );
  const a = (
    data as {
      attempt?: {
        score: number;
        correct_count: number;
        total_questions: number;
        passed: boolean;
      };
    } | null
  )?.attempt;
  refresh();
  if (!a) return done(true, "Respuestas enviadas.");
  return {
    ok: true,
    message: a.passed ? "¡Aprobaste el cuestionario!" : "Intento guardado.",
    at: Date.now(),
    result: {
      score: a.score,
      correct: a.correct_count,
      total: a.total_questions,
      passed: a.passed,
    },
  };
}

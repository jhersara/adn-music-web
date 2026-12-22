"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { z } from "zod";
import { checkOffers, cleanOffers, offerShape, readOffers } from "@/lib/offer-schema";
import { adminOrNull, managerOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import { CURRENCIES, slugify, type ActionState } from "./shared";

const uuid = z.uuid("Identificador no válido.");
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));
const courseSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "El título necesita al menos 3 caracteres.")
      .max(160, "Usa máximo 160 caracteres."),
    slug: z
      .string()
      .trim()
      .max(80)
      .transform((v) => slugify(v))
      .refine(
        (v) => v === "" || v.length >= 3,
        "La URL necesita al menos 3 caracteres.",
      ),
    short_description: optText(240),
    description: z
      .string()
      .trim()
      .min(10, "Describe el curso con al menos 10 caracteres.")
      .max(10_000, "Es demasiado largo."),
    ...offerShape,
    currency: z.enum(CURRENCIES, { message: "Elige una moneda." }),
    category: z.enum([
      "voice",
      "vocal_technique",
      "sheet_music",
      "piano",
      "guitar",
      "theory",
      "other",
    ]),
    level: z.enum(["all", "beginner", "intermediate", "advanced"]),
    instrument: optText(80),
    duration: optText(80),
    teacher_id: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .pipe(uuid.nullable()),
    sort_order: z.coerce.number().int().min(0).max(9999),
    promotion_ends_at: z
      .string()
      .trim()
      .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Elige una fecha válida.")
      .transform((v) =>
        v === "" ? null : new Date(`${v}T23:59:59-05:00`).toISOString(),
      ),
    featured: z.boolean(),
    enrollment_open: z.boolean(),
    status: z.enum(["active", "inactive"]),
  })
  .superRefine(checkOffers)
  // Lo que no se ofrece no guarda precio, nota ni beneficios.
  .transform(cleanOffers);

function readCourse(fd: FormData) {
  const g = (k: string) => String(fd.get(k) ?? "");
  return {
    title: g("title"),
    slug: g("slug") || g("title"),
    short_description: g("short_description"),
    description: g("description"),
    ...readOffers(fd),
    currency: g("currency"),
    category: g("category"),
    level: g("level"),
    instrument: g("instrument"),
    duration: g("duration"),
    teacher_id: g("teacher_id"),
    sort_order: g("sort_order") || "0",
    promotion_ends_at: g("promotion_ends_at"),
    featured: fd.get("featured") === "on",
    enrollment_open: fd.get("enrollment_open") === "on",
    status: fd.get("publish") === "on" ? "active" : "inactive",
  };
}

/** Crea o actualiza un curso. Al crear, lleva a la página de edición para añadir portada y contenido. */
export async function saveCourse(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();

  const id = fd.get("id") ? String(fd.get("id")) : null;
  if (id && !uuid.safeParse(id).success) return denied();

  // El instrumento se elige de la lista del panel (Cursos → Instrumentos); la categoría sale de él.
  const instSlug = String(fd.get("instrument") ?? "").trim();
  let category = "other";
  if (instSlug) {
    const { data: inst } = await admin.supabase
      .from("instruments")
      .select("slug,category")
      .eq("slug", instSlug)
      .maybeSingle<{ slug: string; category: string | null }>();
    if (!inst) return invalid({ instrument: ["Elige un instrumento de la lista."] });
    category = inst.category ?? "other";
  }

  const parsed = courseSchema.safeParse({ ...readCourse(fd), category, instrument: instSlug });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const values = parsed.data;

  if (id) {
    // Un curso de maestro que aún está en borrador o revisión solo se publica desde el panel de revisión.
    const { data: current } = await admin.supabase
      .from("courses")
      .select("status")
      .eq("id", id)
      .maybeSingle<{ status: string }>();
    const inReview =
      current && !["active", "inactive"].includes(current.status);
    const { status, ...rest } = values;
    const { error } = await admin.supabase
      .from("courses")
      .update(inReview ? rest : { ...rest, status })
      .eq("id", id);
    if (error) return dbError(error);
    updateTag("courses");
    if (inReview) return ok("Cambios guardados. El curso sigue en revisión.");
    return ok(
      status === "active"
        ? "Cambios guardados. El curso está publicado."
        : "Cambios guardados. El curso sigue oculto.",
    );
  }

  const { data, error } = await admin.supabase
    .from("courses")
    .insert(values)
    .select("id")
    .single();
  if (error) return dbError(error);
  updateTag("courses");
  redirect(`/admin/cursos/${data.id}?creado=1`);
}

export async function setCourseStatus(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["active", "inactive"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return denied();
  const { error } = await admin.supabase
    .from("courses")
    .update({ status: status.data })
    .eq("id", id.data)
    .in("status", ["active", "inactive"]);
  if (error) return dbError(error);
  updateTag("courses");
  return ok(
    status.data === "active"
      ? "Curso publicado."
      : "Curso oculto del catálogo.",
  );
}

export async function toggleFeatured(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const featured = fd.get("featured") === "true";
  const { error } = await admin.supabase
    .from("courses")
    .update({ featured })
    .eq("id", id.data);
  if (error) return dbError(error);
  updateTag("courses");
  return ok(
    featured ? "Curso destacado en el inicio." : "Ya no está destacado.",
  );
}

/** Solo se borra si nadie lo compró ni se inscribió; si no, se oculta. Así no se pierden historiales ni pagos. */
export async function deleteCourse(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();

  const [{ count: enrolled }, { count: invoiced }] = await Promise.all([
    admin.supabase
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("course_id", id.data),
    admin.supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("course_id", id.data),
  ]);
  if ((enrolled ?? 0) > 0 || (invoiced ?? 0) > 0) {
    return {
      status: "error",
      message:
        "Este curso tiene estudiantes o pagos registrados. En lugar de borrarlo, ocúltalo del catálogo.",
      at: Date.now(),
    };
  }

  const { data: course } = await admin.supabase
    .from("courses")
    .select("image_url")
    .eq("id", id.data)
    .maybeSingle();
  const { error } = await admin.supabase
    .from("courses")
    .delete()
    .eq("id", id.data);
  if (error) return dbError(error, "No se pudo borrar el curso.");

  const path = storagePath(course?.image_url);
  if (path) await admin.supabase.storage.from("course-media").remove([path]);
  updateTag("courses");
  redirect("/admin/cursos?borrado=1");
}

/* ---------- Portada ---------- */

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};
const MAX_IMAGE = 4 * 1024 * 1024;
const BUCKET_PREFIX = "/storage/v1/object/public/course-media/";

function storagePath(url: string | null | undefined) {
  if (!url) return null;
  const i = url.indexOf(BUCKET_PREFIX);
  return i === -1
    ? null
    : decodeURIComponent(url.slice(i + BUCKET_PREFIX.length));
}

export async function uploadCourseCover(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();

  const file = fd.get("cover");
  if (!(file instanceof File) || file.size === 0)
    return invalid({ cover: ["Elige una imagen."] });
  const ext = IMAGE_TYPES[file.type];
  if (!ext)
    return invalid({ cover: ["Usa una imagen JPG, PNG, WebP o AVIF."] });
  if (file.size > MAX_IMAGE)
    return invalid({
      cover: ["La imagen pesa más de 4 MB. Redúcela e inténtalo de nuevo."],
    });

  const path = `courses/${id.data}/cover-${Date.now()}.${ext}`;
  const { error: upErr } = await admin.supabase.storage
    .from("course-media")
    .upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });
  if (upErr) {
    console.error("[admin] subida de portada", upErr.message);
    return {
      status: "error",
      message: "No se pudo subir la imagen. Inténtalo de nuevo.",
      at: Date.now(),
    };
  }

  const { data: pub } = admin.supabase.storage
    .from("course-media")
    .getPublicUrl(path);
  const { data: before } = await admin.supabase
    .from("courses")
    .select("image_url")
    .eq("id", id.data)
    .maybeSingle();
  const { error } = await admin.supabase
    .from("courses")
    .update({ image_url: pub.publicUrl })
    .eq("id", id.data);
  if (error) {
    await admin.supabase.storage.from("course-media").remove([path]);
    return dbError(error);
  }
  const old = storagePath(before?.image_url);
  if (old) await admin.supabase.storage.from("course-media").remove([old]);
  updateTag("courses");
  return ok("Portada actualizada.");
}

export async function removeCourseCover(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { data: before } = await admin.supabase
    .from("courses")
    .select("image_url")
    .eq("id", id.data)
    .maybeSingle();
  const { error } = await admin.supabase
    .from("courses")
    .update({ image_url: null })
    .eq("id", id.data);
  if (error) return dbError(error);
  const old = storagePath(before?.image_url);
  if (old) await admin.supabase.storage.from("course-media").remove([old]);
  updateTag("courses");
  return ok("Portada quitada.");
}

/* ---------- Módulos y lecciones ----------
 * Las usan el admin y el maestro del curso (panel /docente/contenido). */

const notYours = (): ActionState => ({
  status: "error",
  message: "No tienes permiso para cambiar este contenido.",
  at: Date.now(),
});

const moduleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "El título necesita al menos 2 caracteres.")
    .max(160),
  description: optText(2000),
});

export async function saveModule(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await managerOrNull();
  if (!admin) return denied();
  const courseId = uuid.safeParse(fd.get("course_id"));
  if (!courseId.success) return denied();
  const parsed = moduleSchema.safeParse({
    title: fd.get("title") ?? "",
    description: fd.get("description") ?? "",
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);

  const id = fd.get("id") ? uuid.safeParse(fd.get("id")) : null;
  if (id && !id.success) return denied();

  if (id?.success) {
    const { data: rows, error } = await admin.supabase
      .from("course_modules")
      .update(parsed.data)
      .eq("id", id.data)
      .eq("course_id", courseId.data)
      .select("id");
    if (error) return dbError(error);
    if (!rows?.length) return notYours();
    updateTag("courses");
    return ok("Módulo actualizado.");
  }
  const { count } = await admin.supabase
    .from("course_modules")
    .select("id", { count: "exact", head: true })
    .eq("course_id", courseId.data);
  const { error } = await admin.supabase
    .from("course_modules")
    .insert({
      ...parsed.data,
      course_id: courseId.data,
      sort_order: count ?? 0,
    });
  if (error) return dbError(error);
  updateTag("courses");
  return ok("Módulo creado.");
}

export async function deleteModule(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await managerOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { data: rows, error } = await admin.supabase
    .from("course_modules")
    .delete()
    .eq("id", id.data)
    .select("id");
  if (error) return dbError(error, "No se pudo borrar el módulo.");
  if (!rows?.length) return notYours();
  updateTag("courses");
  return ok("Módulo borrado.");
}

const lessonSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "El título necesita al menos 2 caracteres.")
    .max(160),
  description: optText(2000),
  content_type: z.enum(["video", "audio", "pdf", "text", "live", "exercise"]),
  content: optText(20_000),
  duration_minutes: z.coerce
    .number({ message: "Escribe los minutos." })
    .int()
    .min(0)
    .max(10_000),
  is_preview: z.boolean(),
  is_published: z.boolean(),
});

export async function saveLesson(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await managerOrNull();
  if (!admin) return denied();
  const moduleId = uuid.safeParse(fd.get("module_id"));
  if (!moduleId.success) return denied();
  const parsed = lessonSchema.safeParse({
    title: fd.get("title") ?? "",
    description: fd.get("description") ?? "",
    content_type: fd.get("content_type"),
    content: fd.get("content") ?? "",
    duration_minutes: fd.get("duration_minutes") || "0",
    is_preview: fd.get("is_preview") === "on",
    is_published: fd.get("is_published") === "on",
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);

  const v = parsed.data;
  if (
    v.content &&
    (v.content_type === "video" ||
      v.content_type === "audio" ||
      v.content_type === "pdf") &&
    !/^https:\/\//.test(v.content)
  ) {
    return invalid({
      content: [
        "Para video, audio o PDF pega un enlace que empiece por https://",
      ],
    });
  }

  const id = fd.get("id") ? uuid.safeParse(fd.get("id")) : null;
  if (id && !id.success) return denied();

  if (id?.success) {
    const { data: rows, error } = await admin.supabase
      .from("course_lessons")
      .update(v)
      .eq("id", id.data)
      .eq("module_id", moduleId.data)
      .select("id");
    if (error) return dbError(error);
    if (!rows?.length) return notYours();
    updateTag("courses");
    return ok("Lección actualizada.");
  }
  const { count } = await admin.supabase
    .from("course_lessons")
    .select("id", { count: "exact", head: true })
    .eq("module_id", moduleId.data);
  const { error } = await admin.supabase
    .from("course_lessons")
    .insert({ ...v, module_id: moduleId.data, sort_order: count ?? 0 });
  if (error) return dbError(error);
  updateTag("courses");
  return ok("Lección creada.");
}

export async function deleteLesson(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await managerOrNull();
  if (!admin) return denied();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return denied();
  const { data: rows, error } = await admin.supabase
    .from("course_lessons")
    .delete()
    .eq("id", id.data)
    .select("id");
  if (error) return dbError(error, "No se pudo borrar la lección.");
  if (!rows?.length) return notYours();
  updateTag("courses");
  return ok("Lección borrada.");
}

/** Sube o baja un módulo o una lección intercambiando su orden con el vecino. */
export async function moveItem(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await managerOrNull();
  if (!admin) return denied();
  const kind = z.enum(["module", "lesson"]).safeParse(fd.get("kind"));
  const id = uuid.safeParse(fd.get("id"));
  const dir = z.enum(["up", "down"]).safeParse(fd.get("dir"));
  if (!kind.success || !id.success || !dir.success) return denied();

  const table = kind.data === "module" ? "course_modules" : "course_lessons";
  const parent = kind.data === "module" ? "course_id" : "module_id";
  const { data: current } = await admin.supabase
    .from(table)
    .select(`id,sort_order,${parent}`)
    .eq("id", id.data)
    .maybeSingle();
  if (!current) return denied();
  const row = current as unknown as { id: string; sort_order: number } & Record<
    string,
    string
  >;

  const { data: siblings } = await admin.supabase
    .from(table)
    .select("id,sort_order")
    .eq(parent, row[parent])
    .order("sort_order")
    .order("created_at");
  const list = (siblings ?? []) as { id: string; sort_order: number }[];
  const i = list.findIndex((s) => s.id === row.id);
  const j = dir.data === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return ok("");

  // Normaliza el orden (0..n) y cambia de lugar los dos elementos.
  [list[i], list[j]] = [list[j], list[i]];
  const results = await Promise.all(
    list.map((s, idx) =>
      admin.supabase.from(table).update({ sort_order: idx }).eq("id", s.id),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error)
    return dbError(failed.error, "No se pudo cambiar el orden.");
  updateTag("courses");
  return ok("Orden actualizado.");
}

/* ---------- Cuestionario del módulo ----------
 * Uno por módulo. La base revisa que la persona gestione el curso y califica sola las respuestas. */

const quizQuestions = z
  .array(
    z.object({
      prompt: z
        .string()
        .trim()
        .min(3, "Cada pregunta necesita al menos 3 caracteres.")
        .max(2000, "Una pregunta es demasiado larga."),
      options: z
        .array(
          z
            .string()
            .trim()
            .min(1, "Hay una opción vacía.")
            .max(500, "Una opción es demasiado larga."),
        )
        .min(2, "Cada pregunta necesita al menos 2 opciones.")
        .max(6, "Cada pregunta puede tener hasta 6 opciones."),
      correct: z.number().int().min(0),
    }),
  )
  .min(1, "Añade al menos una pregunta.")
  .max(50, "El cuestionario puede tener hasta 50 preguntas.")
  .refine(
    (list) => list.every((q) => q.correct < q.options.length),
    "Marca la respuesta correcta de cada pregunta.",
  );

const quizSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "El título necesita al menos 2 caracteres.")
    .max(180),
  instructions: optText(4000),
  passing_score: z.coerce
    .number({ message: "Escribe un número." })
    .int("Escribe un número entero.")
    .min(1, "Mínimo 1 %.")
    .max(100, "Máximo 100 %."),
  max_attempts: z.union([
    z.literal("").transform(() => null),
    z.coerce
      .number({ message: "Escribe un número." })
      .int("Escribe un número entero.")
      .min(1, "Mínimo 1 intento.")
      .max(20, "Máximo 20 intentos."),
  ]),
  questions: quizQuestions,
});

const OPTION_IDS = ["a", "b", "c", "d", "e", "f"];

export async function saveQuiz(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const who = await managerOrNull();
  if (!who) return denied();
  const moduleId = uuid.safeParse(fd.get("module_id"));
  if (!moduleId.success) return denied();

  let questions: unknown = null;
  try {
    questions = JSON.parse(String(fd.get("questions") ?? ""));
  } catch {
    return invalid({
      questions: ["No se pudieron leer las preguntas. Recarga la página."],
    });
  }
  const parsed = quizSchema.safeParse({
    title: fd.get("title") ?? "",
    instructions: fd.get("instructions") ?? "",
    passing_score: fd.get("passing_score") ?? "",
    max_attempts: String(fd.get("max_attempts") ?? "").trim(),
    questions,
  });
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    const qIssue = parsed.error.issues.find((i) => i.path[0] === "questions");
    return invalid({
      ...flat.fieldErrors,
      questions: qIssue ? [qIssue.message] : undefined,
    });
  }

  const v = parsed.data;
  const { error } = await who.supabase.rpc("save_module_quiz", {
    p_module_id: moduleId.data,
    p_title: v.title,
    p_instructions: v.instructions,
    p_questions: v.questions.map((q, i) => ({
      id: `q${i + 1}`,
      prompt: q.prompt,
      options: q.options.map((text, j) => ({ id: OPTION_IDS[j], text })),
      correctOptionId: OPTION_IDS[q.correct],
    })),
    p_passing_score: v.passing_score,
    p_max_attempts: v.max_attempts,
    p_time_limit_minutes: null,
    p_status: fd.get("publish") === "on" ? "published" : "draft",
  });
  if (error) return dbError(error);
  updateTag("courses");
  return ok(
    fd.get("publish") === "on"
      ? "Cuestionario guardado y publicado."
      : "Cuestionario guardado como borrador.",
  );
}

/** Borra de una vez los cursos de demostración (con sus módulos, lecciones e inscripciones de prueba). Los que tengan pagos se dejan. */
export async function deleteDemoCourses(): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const { data: demos, error } = await admin.supabase.from("courses").select("id,image_url").eq("is_demo", true);
  if (error) return dbError(error);
  if (!demos?.length) return ok("No hay cursos demo.");
  const { data: paid } = await admin.supabase
    .from("invoices")
    .select("course_id")
    .in("course_id", demos.map((d) => d.id));
  const keep = new Set((paid ?? []).map((p) => p.course_id as string));
  const gone = demos.filter((d) => !keep.has(d.id));
  if (gone.length) {
    const { error: delError } = await admin.supabase.from("courses").delete().in("id", gone.map((d) => d.id)).eq("is_demo", true);
    if (delError) return dbError(delError, "No se pudieron borrar los cursos demo.");
    const paths = gone.map((d) => storagePath(d.image_url)).filter((p): p is string => Boolean(p));
    if (paths.length) await admin.supabase.storage.from("course-media").remove(paths);
  }
  updateTag("courses");
  return ok(
    keep.size
      ? `Se borraron ${gone.length} cursos demo. ${keep.size} quedaron porque tienen pagos registrados.`
      : `Se borraron ${gone.length} cursos demo.`,
  );
}

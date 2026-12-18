/** Utilidades del panel que sirven tanto en servidor como en cliente. */

export type ActionState = {
  status: "idle" | "ok" | "error";
  message?: string;
  fields?: Record<string, string[] | undefined>;
  /** Cambia en cada respuesta para que el cliente pueda reaccionar aunque el mensaje se repita. */
  at?: number;
};

export const IDLE: ActionState = { status: "idle" };

export const CURRENCIES = ["COP", "USD", "EUR", "MXN", "ARS", "CLP", "PEN"] as const;

export const CATEGORY_OPTIONS = [
  { value: "voice", label: "Canto" },
  { value: "vocal_technique", label: "Técnica vocal" },
  { value: "piano", label: "Piano" },
  { value: "guitar", label: "Guitarra" },
  { value: "sheet_music", label: "Partituras" },
  { value: "theory", label: "Teoría musical" },
  { value: "other", label: "Otro" },
];

export const LEVEL_OPTIONS = [
  { value: "all", label: "Todos los niveles" },
  { value: "beginner", label: "Principiante" },
  { value: "intermediate", label: "Intermedio" },
  { value: "advanced", label: "Avanzado" },
];

export const MODE_OPTIONS = [
  { value: "live", label: "En vivo" },
  { value: "recorded", label: "Grabado" },
  { value: "hybrid", label: "Mixto" },
];

export const LESSON_TYPES = [
  { value: "video", label: "Video" },
  { value: "audio", label: "Audio" },
  { value: "pdf", label: "PDF" },
  { value: "text", label: "Texto" },
  { value: "live", label: "Clase en vivo" },
  { value: "exercise", label: "Ejercicio" },
];

export const ROLE_OPTIONS = [
  { value: "student", label: "Estudiante" },
  { value: "teacher", label: "Maestro" },
  { value: "admin", label: "Administrador" },
];

export const ENROLLMENT_STATUS = [
  { value: "active", label: "Activa" },
  { value: "completed", label: "Completada" },
  { value: "cancelled", label: "Cancelada" },
];

export const INVOICE_STATUS: Record<string, string> = {
  pending: "Pendiente",
  paid: "Pagado",
  failed: "Fallido",
  refunded: "Reembolsado",
};

/** Tipos de pregunta de los formularios (los mismos que acepta la base). */
export const QUESTION_TYPES = [
  { value: "short_text", label: "Respuesta corta" },
  { value: "long_text", label: "Párrafo" },
  { value: "single_choice", label: "Opción única" },
  { value: "multiple_choice", label: "Varias opciones" },
  { value: "dropdown", label: "Lista desplegable" },
  { value: "yes_no", label: "Sí / No" },
  { value: "number", label: "Número" },
  { value: "date", label: "Fecha" },
  { value: "time", label: "Hora" },
  { value: "email", label: "Correo" },
  { value: "file", label: "Subir archivo" },
  { value: "image", label: "Subir imagen" },
  { value: "image_question", label: "Pregunta con imagen" },
  { value: "info", label: "Texto informativo (sin respuesta)" },
] as const;

/** Estados de las solicitudes de programas especiales. */
export const PROGRAM_STATUS = [
  { value: "pending", label: "Nueva" },
  { value: "in_review", label: "En revisión" },
  { value: "contacted", label: "Contactada" },
  { value: "approved", label: "Aprobada" },
  { value: "rejected", label: "No continúa" },
];

export const labelOf = (list: { value: string; label: string }[], v: string | null | undefined) =>
  list.find((o) => o.value === v)?.label ?? v ?? "—";

export function money(value: number | string | null | undefined, currency = "COP") {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "COP" || currency === "CLP" ? 0 : 2,
  }).format(n);
}

export function number(value: number | string | null | undefined) {
  return new Intl.NumberFormat("es-CO").format(Number(value ?? 0));
}

export function date(value: string | null | undefined, withTime = false) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "America/Bogota",
  }).format(new Date(value));
}

/** "Canto para principiantes" → "canto-para-principiantes" */
export function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Acepta solo rutas internas para evitar redirecciones abiertas (?next=https://otro.sitio). */
export function safeNext(value: FormDataEntryValue | string | null | undefined, fallback = "/panel") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}

/**
 * Ruta interna segura, o null. El navegador ignora tabulaciones y saltos de línea dentro de una dirección
 * y trata «\» como «/»: «/⇥/otro.sitio» se convierte en «//otro.sitio». Por eso se rechazan esos caracteres
 * y además se comprueba que la dirección ya resuelta siga en el mismo sitio.
 */
export function internalPath(value: string): string | null {
  if (!value.startsWith("/") || value.length > 2000) return null;
  if (/[\u0000-\u0020\u007f\\]/.test(value)) return null;
  try {
    const base = "https://interno.invalid";
    const url = new URL(value, base);
    // Una ruta como «/..//otro.sitio» se normaliza a «//otro.sitio».
    return url.origin === base && !url.pathname.startsWith("//") ? value : null;
  } catch {
    return null;
  }
}

/** Acepta solo rutas internas para evitar redirecciones abiertas (?next=https://otro.sitio). */
export function safeNext(value: FormDataEntryValue | string | null | undefined, fallback = "/panel") {
  return (typeof value === "string" && internalPath(value)) || fallback;
}

import "server-only";

import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * Enlaces para invitados sin cuenta (adnmusicacademy.com/r/<enlace>).
 * El enlace sale de una clave secreta del servidor (MEETING_LINK_SECRET) y un valor al azar guardado
 * en la sala. La base guarda solo la huella del enlace, que es lo que se compara al entrar.
 */
const SECRET = process.env.MEETING_LINK_SECRET ?? "";

export const linkReady = () => SECRET.length >= 32;
export const GUEST_TOKEN = /^[A-Za-z0-9_-]{24}$/;

/** Valor al azar nuevo: cambiarlo invalida el enlace anterior. */
export const newNonce = () => randomBytes(18).toString("base64url");

export const guestToken = (roomId: string, nonce: string) =>
  createHmac("sha256", SECRET)
    .update(`reunion:${roomId}:${nonce}`)
    .digest("base64url")
    .slice(0, 24);

/** Huella (SHA-256 en hex) que guarda y compara la base. */
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** Dirección del sitio según la petición (adnmusicacademy.com en producción, la vista previa en local). */
export async function siteOrigin() {
  const { headers } = await import("next/headers");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "adnmusicacademy.com";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

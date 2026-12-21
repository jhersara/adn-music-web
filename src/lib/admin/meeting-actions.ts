"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "./guard";
import { dbError, denied, invalid, ok } from "./errors";
import type { ActionState } from "./shared";
import {
  guestToken,
  linkReady,
  newNonce,
  siteOrigin,
  tokenHash,
} from "@/lib/meeting-link";

const local = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Elige fecha y hora.");
/** La hora que escribe el administrador es hora de Colombia. */
const bogota = (v: string) => `${v}:00-05:00`;

const roomSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Mínimo 3 caracteres.")
      .max(160, "Máximo 160 caracteres."),
    description: z.string().trim().max(4000, "Máximo 4000 caracteres."),
    starts_at: z.union([local, z.literal("")]),
    ends_at: z.union([local, z.literal("")]),
    admission_mode: z.enum(["automatic", "manual"]),
    host_id: z.uuid({ error: "Elige quién dirige la sala." }),
    participants: z.array(z.uuid()).max(500, "Máximo 500 invitados."),
  })
  .refine((d) => !d.starts_at || !d.ends_at || d.ends_at > d.starts_at, {
    path: ["ends_at"],
    message: "Debe terminar después de empezar.",
  });

export async function createMeetingRoom(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const parsed = roomSchema.safeParse({
    name: fd.get("name") ?? "",
    description: fd.get("description") ?? "",
    starts_at: fd.get("starts_at") ?? "",
    ends_at: fd.get("ends_at") ?? "",
    admission_mode: fd.get("admission_mode") ?? "automatic",
    host_id: fd.get("host_id") ?? "",
    participants: fd.getAll("participants").map(String),
  });
  if (!parsed.success) return invalid(z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const { error } = await admin.supabase.rpc("create_admin_meeting_room", {
    p_name: d.name,
    p_description: d.description || null,
    p_starts_at: d.starts_at ? bogota(d.starts_at) : null,
    p_ends_at: d.ends_at ? bogota(d.ends_at) : null,
    p_admission_mode: d.admission_mode,
    p_host_id: d.host_id,
    p_participant_ids: d.participants,
    p_guest_invite_enabled: false,
    p_guest_token_hash: null,
  });
  if (error) return dbError(error);
  refresh();
  return ok("Sala creada. Comparte el enlace con los invitados.");
}

export async function setMeetingRoomState(
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return denied();
  const id = z.uuid().safeParse(fd.get("id"));
  const op = z.enum(["cancel", "reopen"]).safeParse(fd.get("op"));
  if (!id.success || !op.success) return denied();
  const { error } =
    op.data === "cancel"
      ? await admin.supabase.rpc("cancel_admin_meeting_room", {
          p_room_id: id.data,
        })
      : await admin.supabase.rpc("reopen_admin_meeting_room", {
          p_room_id: id.data,
        });
  if (error) return dbError(error);
  refresh();
  return ok(op.data === "cancel" ? "Sala cancelada." : "Sala reabierta.");
}

export type GuestLinkResult =
  | { ok: true; message: string; url: string | null; expiresAt: string | null }
  | { ok: false; message: string };

/**
 * Crea (o cambia) el enlace para personas sin cuenta, o lo desactiva. Al cambiarlo, el anterior deja
 * de servir. La base guarda solo la huella del enlace y vence sola un día después de la reunión.
 */
export async function guestLink(
  roomId: string,
  op: "generate" | "revoke",
): Promise<GuestLinkResult> {
  const admin = await adminOrNull();
  if (!admin)
    return { ok: false, message: "Solo un administrador puede hacer esto." };
  if (!z.uuid().safeParse(roomId).success)
    return { ok: false, message: "Sala no válida." };
  if (op === "revoke") {
    const { error } = await admin.supabase.rpc("set_admin_meeting_guest_link", {
      p_room_id: roomId,
      p_action: "revoke",
    });
    if (error)
      return {
        ok: false,
        message: dbError(error).message ?? "No se pudo desactivar.",
      };
    refresh();
    return {
      ok: true,
      message: "Enlace desactivado: ya nadie puede entrar con él.",
      url: null,
      expiresAt: null,
    };
  }
  if (!linkReady())
    return {
      ok: false,
      message:
        "Falta configurar la clave de los enlaces (MEETING_LINK_SECRET).",
    };
  const nonce = newNonce();
  const token = guestToken(roomId, nonce);
  const { data, error } = await admin.supabase.rpc(
    "set_admin_meeting_guest_link",
    {
      p_room_id: roomId,
      p_action: "generate",
      p_token_hash: tokenHash(token),
      p_nonce: nonce,
    },
  );
  if (error)
    return {
      ok: false,
      message: error.message || "No se pudo crear el enlace.",
    };
  refresh();
  return {
    ok: true,
    message: "Enlace listo para compartir.",
    url: `${await siteOrigin()}/r/${token}`,
    expiresAt:
      (data as { guestInviteExpiresAt?: string } | null)
        ?.guestInviteExpiresAt ?? null,
  };
}

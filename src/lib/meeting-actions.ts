"use server";

import { randomUUID } from "node:crypto";
import { TrackSource } from "livekit-server-sdk";
import { isThrottled, recordAttempt } from "@/lib/auth/throttle";
import { isUuid, loadMeeting, meetingWindow } from "@/lib/meeting";
import { GUEST_TOKEN, tokenHash } from "@/lib/meeting-link";
import {
  insidePermission,
  liveToken,
  livekitReady,
  livekitUrl,
  meetingRoomName,
  rooms,
  type LiveMeta,
} from "@/lib/livekit";
import { createClient } from "@/lib/supabase/server";

/**
 * Acciones de las salas de reunión. El servidor decide quién entra, si espera aprobación y quién
 * modera; el navegador solo recibe un pase de entrada con permisos fijos.
 */

export type MeetingJoin =
  | { ok: true; token: string; url: string; waiting: boolean }
  | { ok: false; message: string };
type ModResult = { ok: boolean; message: string };

const NOT_READY =
  "La sala de reunión todavía no está configurada. Avísale a la academia.";
const GUEST_ID =
  /^invitado-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validTarget = (identity: string) =>
  isUuid(identity) || GUEST_ID.test(identity);
const nowMs = () => Date.now();

const CLOSED: Record<string, string> = {
  early: "La sala todavía no está abierta. Se abre 30 minutos antes.",
  late: "Esta reunión ya terminó.",
  ended: "Esta reunión ya terminó.",
  cancelled: "Esta reunión fue cancelada.",
};

/** Entrada de alguien con cuenta (anfitrión, administrador o invitado de la lista). */
export async function joinMeeting(roomId: string): Promise<MeetingJoin> {
  if (!livekitReady()) return { ok: false, message: NOT_READY };
  const { supabase, info } = await loadMeeting(roomId);
  if (!info)
    return {
      ok: false,
      message: "No tienes una invitación para esta reunión.",
    };
  const { state } = meetingWindow(info, nowMs(), info.isHost);
  if (state !== "open") return { ok: false, message: CLOSED[state] };

  // La base revisa la invitación y, si el anfitrión aprueba la entrada, deja a la persona en espera.
  const { data, error } = await supabase.rpc("get_live_room_access", {
    p_room_type: "meeting",
    p_room_id: info.id,
  });
  if (error)
    return {
      ok: false,
      message: error.message || "No tienes acceso a esta reunión.",
    };
  const waiting =
    !info.isHost &&
    Boolean((data as { admissionPending?: boolean } | null)?.admissionPending);

  const token = await liveToken({
    room: meetingRoomName(info.id),
    identity: info.me.id,
    name: info.me.name,
    role: info.isHost ? "host" : "member",
    waiting,
  });
  return { ok: true, token, url: livekitUrl(), waiting };
}

type GuestRoom = {
  error?: string;
  message?: string;
  room?: {
    id: string;
    status: string;
    admissionMode: string;
    startsAt: string | null;
    endsAt: string | null;
  };
};

/** Entrada de una persona sin cuenta con el enlace de invitado. */
export async function joinAsGuest(
  token: string,
  rawName: string,
): Promise<MeetingJoin> {
  if (!livekitReady()) return { ok: false, message: NOT_READY };
  const name = rawName.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 60)
    return { ok: false, message: "Escribe tu nombre (entre 2 y 60 letras)." };
  if (!GUEST_TOKEN.test(token))
    return { ok: false, message: "El enlace de invitación no es válido." };

  const supabase = await createClient();
  const hash = tokenHash(token);
  if (await isThrottled(supabase, "guest", hash))
    return {
      ok: false,
      message:
        "Hiciste demasiados intentos seguidos. Espera 15 minutos y vuelve a intentarlo.",
    };
  await recordAttempt(supabase, "guest", hash);

  const { data, error } = await supabase.rpc("get_guest_meeting_room", {
    p_token_hash: hash,
  });
  const res = data as GuestRoom | null;
  if (error || !res?.room)
    return {
      ok: false,
      message:
        res?.message ||
        "El enlace de invitación no es válido o fue desactivado.",
    };
  const { state } = meetingWindow(res.room, nowMs());
  if (state !== "open") return { ok: false, message: CLOSED[state] };

  const waiting = res.room.admissionMode === "manual";
  const lkToken = await liveToken({
    room: meetingRoomName(res.room.id),
    identity: `invitado-${randomUUID()}`,
    name,
    role: "guest",
    waiting,
  });
  return { ok: true, token: lkToken, url: livekitUrl(), waiting };
}

/* ── Moderación: solo el anfitrión o un administrador ──────────────────────────────────── */

async function asHost(roomId: string) {
  if (!livekitReady()) return null;
  const { supabase, info } = await loadMeeting(roomId);
  if (!info?.isHost) return null;
  return { supabase, info, room: meetingRoomName(info.id) };
}

const DENIED = { ok: false, message: "Solo el anfitrión puede hacer esto." };
const FAILED = {
  ok: false,
  message: "No se pudo completar. Inténtalo de nuevo.",
};

/** Silencia el micrófono de una persona, o de todos menos el anfitrión. */
export async function muteInMeeting(
  roomId: string,
  identity?: string,
): Promise<ModResult> {
  const ctx = await asHost(roomId);
  if (!ctx) return DENIED;
  if (identity !== undefined && !validTarget(identity))
    return { ok: false, message: "Participante no válido." };
  try {
    const people = await rooms().listParticipants(ctx.room);
    const targets = people.filter((p) =>
      identity ? p.identity === identity : p.identity !== ctx.info.me.id,
    );
    await Promise.all(
      targets.flatMap((p) =>
        p.tracks
          .filter((t) => t.source === TrackSource.MICROPHONE && !t.muted)
          .map((t) =>
            rooms().mutePublishedTrack(ctx.room, p.identity, t.sid, true),
          ),
      ),
    );
    return {
      ok: true,
      message: identity ? "Micrófono silenciado." : "Silenciaste a todos.",
    };
  } catch {
    return FAILED;
  }
}

/** Deja entrar a quien espera: le da permisos para ver, oír y hablar. */
export async function admitToMeeting(
  roomId: string,
  identity: string,
): Promise<ModResult> {
  const ctx = await asHost(roomId);
  if (!ctx) return DENIED;
  if (!validTarget(identity))
    return { ok: false, message: "Participante no válido." };
  try {
    const p = await rooms().getParticipant(ctx.room, identity);
    let meta: LiveMeta = { role: GUEST_ID.test(identity) ? "guest" : "member" };
    try {
      meta = {
        ...meta,
        ...(JSON.parse(p.metadata || "{}") as Partial<LiveMeta>),
      };
    } catch {
      // Si los datos no se leen, se conserva el papel según el tipo de participante.
    }
    if (isUuid(identity))
      await ctx.supabase.rpc("apply_live_room_control", {
        p_room_type: "meeting",
        p_room_id: ctx.info.id,
        p_command: "admit-participant",
        p_payload: { targetId: identity },
      });
    await rooms().updateParticipant(
      ctx.room,
      identity,
      JSON.stringify({ role: meta.role }),
      insidePermission,
    );
    return {
      ok: true,
      message: `${p.name || "La persona"} ya está en la sala.`,
    };
  } catch {
    return {
      ok: false,
      message: "No pudimos dejarlo entrar. Puede que ya haya salido.",
    };
  }
}

/** Rechaza a quien espera, o saca a alguien de la sala. Si tiene cuenta, la base lo deja anotado. */
export async function removeFromMeeting(
  roomId: string,
  identity: string,
  reject = false,
): Promise<ModResult> {
  const ctx = await asHost(roomId);
  if (!ctx) return DENIED;
  if (!validTarget(identity) || identity === ctx.info.me.id)
    return { ok: false, message: "Participante no válido." };
  if (isUuid(identity))
    await ctx.supabase.rpc("apply_live_room_control", {
      p_room_type: "meeting",
      p_room_id: ctx.info.id,
      p_command: reject ? "reject-participant" : "remove-participant",
      p_payload: { targetId: identity },
    });
  try {
    await rooms().removeParticipant(ctx.room, identity);
    return {
      ok: true,
      message: reject ? "No lo dejaste entrar." : "Lo sacaste de la sala.",
    };
  } catch {
    return FAILED;
  }
}

/** Termina la reunión para todos: cierra la sala y la marca como terminada (el enlace de invitado se desactiva). */
export async function endMeeting(roomId: string): Promise<ModResult> {
  const ctx = await asHost(roomId);
  if (!ctx) return DENIED;
  const { error } = await ctx.supabase.rpc("apply_live_room_control", {
    p_room_type: "meeting",
    p_room_id: ctx.info.id,
    p_command: "end-class",
    p_payload: {},
  });
  try {
    await rooms().deleteRoom(ctx.room);
  } catch {
    // Si la sala ya no existe en LiveKit, basta con marcarla en la base.
  }
  if (error)
    return {
      ok: false,
      message: "Cerramos la sala, pero no pudimos marcarla como terminada.",
    };
  return { ok: true, message: "Reunión terminada." };
}

"use server";

import { TrackSource } from "livekit-server-sdk";
import { classroomWindow, loadClassroom } from "@/lib/classroom";
import {
  classroomToken,
  livekitReady,
  livekitUrl,
  roomName,
  rooms,
} from "@/lib/livekit";

/**
 * Acciones del aula virtual. Todo se decide aquí, en el servidor: quién entra, a qué hora y quién
 * puede silenciar o sacar a otros. El navegador solo recibe un pase de entrada con permisos fijos.
 */

export type JoinResult =
  { ok: true; token: string; url: string } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nowMs = () => Date.now();

/** Pase de entrada al aula. Al pedirlo, la base marca la asistencia del estudiante (presente o tarde). */
export async function joinClassroom(sessionId: string): Promise<JoinResult> {
  if (!livekitReady())
    return {
      ok: false,
      message:
        "El aula virtual todavía no está configurada. Avísale a la academia.",
    };
  const { supabase, info } = await loadClassroom(sessionId);
  if (!info) return { ok: false, message: "No tienes acceso a esta clase." };
  if (info.meetingUrl)
    return {
      ok: false,
      message: "Esta clase usa otro enlace de videollamada.",
    };

  const { state } = classroomWindow(info, nowMs());
  if (state === "early")
    return { ok: false, message: "El aula todavía no está abierta." };
  if (state === "late" || state === "completed")
    return { ok: false, message: "Esta clase ya terminó." };
  if (state === "cancelled")
    return { ok: false, message: "Esta clase fue cancelada." };

  // Revisa en la base que sea miembro de la clase y registra su entrada (asistencia automática).
  const { error } = await supabase.rpc("get_live_room_access", {
    p_room_type: "session",
    p_room_id: info.id,
  });
  if (error)
    return {
      ok: false,
      message: error.message || "No tienes acceso a esta clase.",
    };

  const token = await classroomToken({
    sessionId: info.id,
    userId: info.me.id,
    name: info.me.name,
    teacher: info.isTeacher,
  });
  return { ok: true, token, url: livekitUrl() };
}

/** Registra la salida del estudiante (suma los minutos que estuvo conectado). */
export async function leaveClassroom(sessionId: string) {
  if (!UUID.test(sessionId)) return;
  const { supabase, info } = await loadClassroom(sessionId);
  if (!info || info.isTeacher) return;
  await supabase.rpc("record_live_session_leave", { p_session_id: info.id });
}

type ModResult = { ok: boolean; message: string };

/** Solo el maestro de la clase (o un administrador). */
async function asTeacher(sessionId: string) {
  if (!livekitReady()) return null;
  const { supabase, info } = await loadClassroom(sessionId);
  if (!info?.isTeacher) return null;
  return { supabase, info, room: roomName(info.id) };
}

/** Silencia el micrófono de una persona, o de todos menos el maestro si no se indica a quién. */
export async function muteInClassroom(
  sessionId: string,
  identity?: string,
): Promise<ModResult> {
  const ctx = await asTeacher(sessionId);
  if (!ctx)
    return { ok: false, message: "Solo el maestro puede silenciar a otros." };
  if (identity !== undefined && !UUID.test(identity))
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
    return { ok: false, message: "No pudimos silenciar. Inténtalo de nuevo." };
  }
}

/** Saca a una persona del aula. Puede volver a entrar si sigue inscrita. */
export async function removeFromClassroom(
  sessionId: string,
  identity: string,
): Promise<ModResult> {
  const ctx = await asTeacher(sessionId);
  if (!ctx)
    return {
      ok: false,
      message: "Solo el maestro puede sacar a alguien del aula.",
    };
  if (!UUID.test(identity) || identity === ctx.info.me.id)
    return { ok: false, message: "Participante no válido." };
  try {
    await rooms().removeParticipant(ctx.room, identity);
    return { ok: true, message: "Lo sacaste del aula." };
  } catch {
    return { ok: false, message: "No pudimos sacarlo. Inténtalo de nuevo." };
  }
}

/** Cierra el aula para todos y marca la clase como dada. */
export async function endClassroom(sessionId: string): Promise<ModResult> {
  const ctx = await asTeacher(sessionId);
  if (!ctx)
    return { ok: false, message: "Solo el maestro puede terminar la clase." };
  if (new Date(ctx.info.startsAt).getTime() > nowMs())
    return { ok: false, message: "La clase todavía no ha empezado." };
  try {
    await rooms().deleteRoom(ctx.room);
  } catch {
    // Si la sala ya no existe en LiveKit, igual marcamos la clase como dada.
  }
  const { error } = await ctx.supabase
    .from("class_sessions")
    .update({ status: "completed" })
    .eq("id", ctx.info.id)
    .eq("status", "scheduled");
  if (error)
    return {
      ok: false,
      message: "Cerramos el aula, pero no pudimos marcar la clase como dada.",
    };
  return { ok: true, message: "Clase terminada." };
}

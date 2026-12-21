import "server-only";

import { createClient } from "@/lib/supabase/server";

/**
 * Salas de reunión (meeting_rooms) para quien tiene cuenta. La base decide quién puede verlas (RLS:
 * administradores e invitados de la sala); aquí se arma lo que necesita la página y su horario.
 */

export type MeetingInfo = {
  id: string;
  name: string;
  description: string | null;
  startsAt: string | null;
  endsAt: string | null;
  status: string;
  manual: boolean;
  hostId: string | null;
  hostName: string | null;
  me: { id: string; name: string; role: string };
  isHost: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

/** Las salas se abren 30 minutos antes; si no tienen fecha, están abiertas. Cierran 3 horas después del final. */
const OPENS_BEFORE = 30 * 60_000;
const CLOSES_AFTER = 3 * 60 * 60_000;

export type MeetingWindow = "early" | "open" | "late" | "cancelled" | "ended";

export function meetingWindow(
  m: { startsAt: string | null; endsAt: string | null; status: string },
  now: number,
  host = false,
) {
  if (m.status === "cancelled")
    return { state: "cancelled" as const, opensAt: 0 };
  if (m.status === "ended") return { state: "ended" as const, opensAt: 0 };
  const opensAt = m.startsAt
    ? new Date(m.startsAt).getTime() - OPENS_BEFORE
    : 0;
  const closesAt = m.endsAt
    ? new Date(m.endsAt).getTime() + CLOSES_AFTER
    : Infinity;
  // El anfitrión puede abrir antes para preparar; después del cierre nadie entra.
  const state: MeetingWindow =
    !host && now < opensAt ? "early" : now > closesAt ? "late" : "open";
  return { state, opensAt };
}

export async function loadMeeting(id: string) {
  const supabase = await createClient();
  if (!UUID.test(id))
    return { supabase, info: null, reason: "missing" as const };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, info: null, reason: "auth" as const };

  const [{ data: me }, { data: room }] = await Promise.all([
    supabase
      .from("profiles")
      .select("name, role")
      .eq("id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("meeting_rooms")
      .select(
        "id, name, description, starts_at, ends_at, status, admission_mode, host_id, created_by",
      )
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (!me || !room) return { supabase, info: null, reason: "missing" as const };

  const hostId: string | null = room.host_id ?? room.created_by ?? null;
  const { data: host } = hostId
    ? await supabase
        .from("profiles")
        .select("name")
        .eq("id", hostId)
        .maybeSingle()
    : { data: null };

  const info: MeetingInfo = {
    id: room.id,
    name: room.name,
    description: room.description,
    startsAt: room.starts_at,
    endsAt: room.ends_at,
    status: room.status,
    manual: room.admission_mode === "manual",
    hostId,
    hostName: host?.name ?? null,
    me: { id: user.id, name: me.name || "Participante", role: me.role },
    isHost:
      me.role === "admin" ||
      user.id === room.host_id ||
      user.id === room.created_by,
  };
  return { supabase, info, reason: null };
}

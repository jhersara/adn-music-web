import type { Metadata } from "next";
import { Suspense } from "react";
import { OpensIn } from "@/components/classroom/opens-in";
import { Meeting } from "@/components/meeting/meeting";
import { MeetingNotice } from "@/components/meeting/notice";
import { livekitReady } from "@/lib/livekit";
import { meetingWindow } from "@/lib/meeting";
import { GUEST_TOKEN, tokenHash } from "@/lib/meeting-link";
import { dateTime } from "@/lib/panel";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Invitación a una reunión",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type GuestRoom = {
  error?: string;
  message?: string;
  room?: {
    id: string;
    name: string;
    description: string | null;
    status: string;
    admissionMode: string;
    startsAt: string | null;
    endsAt: string | null;
  };
};

const nowMs = () => Date.now();

/** Entrada de invitados sin cuenta: adnmusicacademy.com/r/<enlace>. */
async function Invite({
  params,
}: {
  params: PageProps<"/r/[token]">["params"];
}) {
  const { token } = await params;
  const invalid = (
    <MeetingNotice title="Este enlace no sirve" back={null}>
      <p>
        Puede que esté incompleto, que haya vencido o que lo hayan desactivado.
        Pídele uno nuevo a quien te invitó.
      </p>
    </MeetingNotice>
  );
  if (!GUEST_TOKEN.test(token)) return invalid;

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_guest_meeting_room", {
    p_token_hash: tokenHash(token),
  });
  const res = data as GuestRoom | null;
  if (res?.error === "ROOM_ENDED")
    return (
      <MeetingNotice title="Esta reunión ya terminó" back={null}>
        <p>¡Gracias por tu interés en ADN Music!</p>
      </MeetingNotice>
    );
  if (res?.error === "ROOM_CANCELLED")
    return (
      <MeetingNotice title="Esta reunión fue cancelada" back={null}>
        <p>Si tienes dudas, escríbele a quien te invitó.</p>
      </MeetingNotice>
    );
  if (!res?.room) return invalid;

  const room = res.room;
  const when = room.startsAt ? dateTime(room.startsAt) : null;
  const { state, opensAt } = meetingWindow(room, nowMs());
  if (state === "late" || state === "ended")
    return (
      <MeetingNotice title="Esta reunión ya terminó" back={null}>
        <p>{room.name}</p>
      </MeetingNotice>
    );
  if (state === "early")
    return (
      <MeetingNotice title={room.name} back={null}>
        {when && (
          <p className="first-letter:uppercase">{when} (hora Colombia)</p>
        )}
        <OpensIn at={opensAt} />
      </MeetingNotice>
    );
  if (!livekitReady())
    return (
      <MeetingNotice title="La sala todavía no está lista" back={null}>
        <p>Inténtalo de nuevo en unos minutos.</p>
      </MeetingNotice>
    );

  const subtitle = [
    when,
    room.admissionMode === "manual"
      ? "El anfitrión aprueba cada entrada"
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Meeting
      roomId={room.id}
      title={room.name}
      subtitle={subtitle || "Reunión de ADN Music"}
      startsAt={room.startsAt}
      endsAt={room.endsAt}
      hostId={null}
      hostName={null}
      isHost={false}
      me={null}
      guestToken={token}
      back={null}
    />
  );
}

export default function InvitePage({ params }: PageProps<"/r/[token]">) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center text-muted">
          Abriendo la invitación…
        </div>
      }
    >
      <Invite params={params} />
    </Suspense>
  );
}

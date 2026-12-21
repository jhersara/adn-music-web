import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OpensIn } from "@/components/classroom/opens-in";
import { Meeting } from "@/components/meeting/meeting";
import { MeetingNotice } from "@/components/meeting/notice";
import { livekitReady } from "@/lib/livekit";
import { loadMeeting, meetingWindow, type MeetingInfo } from "@/lib/meeting";
import { dateTime } from "@/lib/panel";

export const metadata: Metadata = {
  title: "Sala de reunión",
  robots: { index: false },
};

const nowMs = () => Date.now();

const backFor = (info: MeetingInfo | null) =>
  info?.me.role === "admin"
    ? { href: "/admin/reuniones", label: "Volver a las salas" }
    : info?.me.role === "teacher"
      ? { href: "/docente", label: "Ir a mi panel" }
      : { href: "/panel", label: "Ir a mi panel" };

async function Room({
  params,
}: {
  params: PageProps<"/reunion/[id]">["params"];
}) {
  const { id } = await params;
  const { info, reason } = await loadMeeting(id);
  if (reason === "auth")
    redirect(`/login?next=${encodeURIComponent(`/reunion/${id}`)}`);
  const back = backFor(info);

  if (!info)
    return (
      <MeetingNotice title="No encontramos esta reunión" back={back}>
        <p>
          Puede que el enlace esté mal o que no estés en la lista de invitados.
          Pídele el enlace a quien organiza.
        </p>
      </MeetingNotice>
    );

  const when = info.startsAt ? dateTime(info.startsAt) : null;
  const { state, opensAt } = meetingWindow(info, nowMs(), info.isHost);
  if (state === "cancelled")
    return (
      <MeetingNotice title="Esta reunión fue cancelada" back={back}>
        <p>{info.name}</p>
      </MeetingNotice>
    );
  if (state === "ended" || state === "late")
    return (
      <MeetingNotice title="Esta reunión ya terminó" back={back}>
        <p>{info.name}</p>
      </MeetingNotice>
    );
  if (state === "early")
    return (
      <MeetingNotice title={info.name} back={back}>
        {when && <p className="first-letter:uppercase">{when}</p>}
        <OpensIn at={opensAt} />
      </MeetingNotice>
    );
  if (!livekitReady())
    return (
      <MeetingNotice title="La sala todavía no está lista" back={back}>
        <p>
          La academia está terminando de configurar las salas. Inténtalo más
          tarde.
        </p>
      </MeetingNotice>
    );

  const subtitle = [
    info.hostName && !info.isHost ? `Anfitrión: ${info.hostName}` : null,
    when,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Meeting
      roomId={info.id}
      title={info.name}
      subtitle={subtitle || "Reunión en vivo"}
      startsAt={info.startsAt}
      endsAt={info.endsAt}
      hostId={info.hostId}
      hostName={info.hostName}
      isHost={info.isHost}
      me={{ id: info.me.id, name: info.me.name }}
      back={back}
    />
  );
}

export default function MeetingPage({ params }: PageProps<"/reunion/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center text-muted">
          Abriendo la sala…
        </div>
      }
    >
      <Room params={params} />
    </Suspense>
  );
}

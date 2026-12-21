"use client";

import "@livekit/components-styles";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LiveKitRoom,
  useLocalParticipant,
  useRoomContext,
} from "@livekit/components-react";
import { DisconnectReason, RoomEvent } from "livekit-client";
import { toast } from "sonner";
import { STORE, saved } from "@/components/classroom/classroom";
import { captureFor, publishFor } from "@/components/classroom/audio";
import type { RoomKit } from "@/components/classroom/kit";
import { Lobby, type Choices } from "@/components/classroom/lobby";
import { roomOptionsFor } from "@/components/classroom/options";
import { RoomView } from "@/components/classroom/room-view";
import {
  admitToMeeting,
  endMeeting,
  joinAsGuest,
  joinMeeting,
  muteInMeeting,
  removeFromMeeting,
  type MeetingJoin,
} from "@/lib/meeting-actions";

export type MeetingProps = {
  roomId: string;
  title: string;
  subtitle: string;
  startsAt: string | null;
  endsAt: string | null;
  hostId: string | null;
  hostName: string | null;
  isHost: boolean;
  /** Con cuenta: su nombre. Invitado sin cuenta: null (lo escribe antes de entrar). */
  me: { id: string; name: string } | null;
  /** Enlace de invitado, solo para quien entra sin cuenta. */
  guestToken?: string;
  back: { href: string; label: string } | null;
};

type Phase =
  | { at: "name" }
  | { at: "lobby" }
  | {
      at: "room";
      token: string;
      url: string;
      choices: Choices;
      waiting: boolean;
    }
  | { at: "left"; reason: keyof typeof LEFT };

/** Sala de reunión: (nombre del invitado) → sala de espera → sala en vivo, con espera de aprobación si aplica. */
export function Meeting(props: MeetingProps) {
  const guest = !props.me;
  const [phase, setPhase] = useState<Phase>({ at: guest ? "name" : "lobby" });
  const [name, setName] = useState(props.me?.name ?? "");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initial] = useState(saved);

  const join = useCallback(
    async (choices: Choices) => {
      setJoining(true);
      setError(null);
      try {
        localStorage.setItem(STORE, JSON.stringify(choices));
      } catch {
        // Modo privado: no pasa nada si no se guarda.
      }
      const fail = {
        ok: false as const,
        message: "No pudimos conectar con la sala. Revisa tu internet.",
      };
      const res: MeetingJoin = await (
        props.guestToken
          ? joinAsGuest(props.guestToken, name)
          : joinMeeting(props.roomId)
      ).catch(() => fail);
      setJoining(false);
      if (!res.ok) return setError(res.message);
      setPhase({
        at: "room",
        token: res.token,
        url: res.url,
        choices,
        waiting: res.waiting,
      });
    },
    [props.guestToken, props.roomId, name],
  );

  const onDisconnected = useCallback((reason?: DisconnectReason) => {
    setPhase({
      at: "left",
      reason:
        reason === DisconnectReason.PARTICIPANT_REMOVED
          ? "removed"
          : reason === DisconnectReason.ROOM_DELETED
            ? "ended"
            : reason === DisconnectReason.CLIENT_INITIATED
              ? "self"
              : "lost",
    });
  }, []);

  if (phase.at === "name")
    return (
      <GuestName
        {...props}
        initial={name}
        onDone={(n) => {
          setName(n);
          setPhase({ at: "lobby" });
        }}
      />
    );

  if (phase.at === "lobby")
    return (
      <Lobby
        name={name}
        title={props.title}
        subtitle={props.subtitle}
        joining={joining}
        error={error}
        initial={initial}
        onJoin={join}
        eyebrow="Sala de reunión"
        cta="Entrar a la reunión"
      />
    );

  if (phase.at === "left")
    return (
      <Left
        reason={phase.reason}
        back={props.back}
        onRejoin={() => setPhase({ at: "lobby" })}
      />
    );

  return (
    <LiveMeeting
      {...props}
      name={name}
      token={phase.token}
      url={phase.url}
      choices={phase.choices}
      waiting={phase.waiting}
      onDisconnected={onDisconnected}
    />
  );
}

/* ── Nombre del invitado sin cuenta ─────────────────────────────────────────────────────── */

function GuestName({
  title,
  subtitle,
  initial,
  onDone,
}: MeetingProps & { initial: string; onDone: (name: string) => void }) {
  const [value, setValue] = useState(initial);
  const clean = value.replace(/\s+/g, " ").trim();
  const ok = clean.length >= 2 && clean.length <= 60;
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-5 py-12">
      <div className="grid gap-2">
        <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
          Te invitaron a una reunión
        </p>
        <h1 className="text-[clamp(1.75rem,5vw,2.5rem)] leading-[1.05] font-black tracking-[-0.03em]">
          {title}
        </h1>
        <p className="text-muted">{subtitle}</p>
      </div>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onDone(clean);
        }}
      >
        <label htmlFor="guest-name" className="text-sm font-semibold">
          ¿Cómo te llamas?
        </label>
        <input
          id="guest-name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={60}
          autoComplete="name"
          autoFocus
          aria-describedby="guest-name-hint"
          className="h-12 rounded-xl border border-line-strong bg-surface px-4 text-base placeholder:text-muted-2 focus:border-paper focus:outline-none"
          placeholder="Tu nombre y apellido"
        />
        <p id="guest-name-hint" className="text-xs text-muted">
          Así te verán en la reunión. No necesitas crear una cuenta.
        </p>
        <button
          type="submit"
          disabled={!ok}
          className="btn btn-primary h-12 w-full disabled:opacity-50"
        >
          Continuar
        </button>
      </form>
    </main>
  );
}

/* ── Sala en vivo ──────────────────────────────────────────────────────────────────────── */

function LiveMeeting({
  token,
  url,
  choices,
  waiting,
  onDisconnected,
  name,
  ...props
}: MeetingProps & {
  name: string;
  token: string;
  url: string;
  choices: Choices;
  waiting: boolean;
  onDisconnected: (r?: DisconnectReason) => void;
}) {
  const options = useMemo(() => roomOptionsFor(choices), [choices]);
  const { roomId } = props;
  const kit = useMemo<RoomKit>(
    () => ({
      words: {
        place: "sala",
        host: "Anfitrión",
        member: "Invitado",
        end: "Terminar la reunión para todos",
        endConfirm:
          "¿Terminar la reunión para todos? Se cerrará la sala y el enlace de invitados dejará de servir.",
        chatEmpty:
          "Los mensajes de la reunión aparecen aquí. Solo los ven quienes están en la sala.",
      },
      mute: (identity) => muteInMeeting(roomId, identity),
      remove: (identity) => removeFromMeeting(roomId, identity),
      end: () => endMeeting(roomId),
      admit: (identity) => admitToMeeting(roomId, identity),
      reject: (identity) => removeFromMeeting(roomId, identity, true),
    }),
    [roomId],
  );

  return (
    <LiveKitRoom
      serverUrl={url}
      token={token}
      connect
      // Quien espera aprobación no puede publicar: cámara y micrófono se encienden al ser admitido.
      audio={!waiting && choices.mic}
      video={!waiting && choices.cam}
      options={options}
      onDisconnected={onDisconnected}
      onError={(e) => toast.error(e.message || "Hubo un problema con la sala.")}
      onMediaDeviceFailure={() =>
        toast.error(
          "No pudimos usar tu cámara o micrófono. Revisa los permisos del navegador.",
        )
      }
      data-lk-theme="default"
      className="adn-classroom h-dvh"
    >
      <Gate waiting={waiting} choices={choices} hostName={props.hostName}>
        <RoomView
          title={props.title}
          subtitle={props.subtitle}
          startsAt={props.startsAt}
          endsAt={props.endsAt}
          me={props.me ?? { id: "", name }}
          teacherId={props.hostId}
          isTeacher={props.isHost}
          instrumentAtJoin={choices.instrument}
          kit={kit}
        />
      </Gate>
    </LiveKitRoom>
  );
}

/** Muestra la espera hasta que el anfitrión deja entrar; entonces enciende cámara y micrófono. */
function Gate({
  waiting,
  choices,
  hostName,
  children,
}: {
  waiting: boolean;
  choices: Choices;
  hostName: string | null;
  children: React.ReactNode;
}) {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const [, bump] = useState(0);
  useEffect(() => {
    const update = () => bump((n) => n + 1);
    room.on(RoomEvent.ParticipantPermissionsChanged, update);
    room.on(RoomEvent.Connected, update);
    return () => {
      room.off(RoomEvent.ParticipantPermissionsChanged, update);
      room.off(RoomEvent.Connected, update);
    };
  }, [room]);

  const canSee = localParticipant.permissions?.canSubscribe;
  const inside = waiting ? canSee === true : canSee !== false;

  const published = useRef(!waiting);
  useEffect(() => {
    if (!inside || published.current) return;
    published.current = true;
    toast.success("¡Ya estás en la reunión!");
    const lp = room.localParticipant;
    void (async () => {
      try {
        if (choices.mic)
          await lp.setMicrophoneEnabled(
            true,
            {
              ...room.options.audioCaptureDefaults,
              ...captureFor(choices.instrument),
            },
            publishFor(choices.instrument),
          );
        if (choices.cam) await lp.setCameraEnabled(true);
      } catch {
        toast.error(
          "No pudimos encender tu cámara o micrófono. Usa los botones de abajo.",
        );
      }
    })();
  }, [inside, room, choices]);

  if (inside) return <>{children}</>;
  return (
    <main className="grid h-dvh place-items-center bg-ink px-5 text-center text-paper">
      <div className="grid max-w-sm gap-5">
        <span
          className="mx-auto size-12 animate-spin rounded-full border-4 border-line-strong border-t-brand"
          aria-hidden="true"
        />
        <h1 className="text-2xl font-black tracking-tight">
          Esperando a que te dejen entrar
        </h1>
        <p className="text-muted" role="status">
          {hostName
            ? `${hostName} ya sabe que estás aquí.`
            : "El anfitrión ya sabe que estás aquí."}{" "}
          Apenas te admita, entrarás a la reunión. No cierres esta página.
        </p>
        <button
          type="button"
          onClick={() => void room.disconnect()}
          className="btn btn-ghost h-12 w-full"
        >
          Salir
        </button>
      </div>
    </main>
  );
}

/* ── Salida ────────────────────────────────────────────────────────────────────────────── */

const LEFT = {
  self: {
    title: "Saliste de la reunión",
    text: "Puedes volver a entrar mientras la sala siga abierta.",
  },
  removed: {
    title: "No estás en la reunión",
    text: "El anfitrión te sacó de la sala o no aprobó tu entrada. Si fue un error, escríbele.",
  },
  ended: {
    title: "La reunión terminó",
    text: "El anfitrión cerró la sala. ¡Gracias por participar!",
  },
  lost: {
    title: "Se cortó la conexión",
    text: "Revisa tu internet y vuelve a entrar.",
  },
};

function Left({
  reason,
  back,
  onRejoin,
}: {
  reason: keyof typeof LEFT;
  back: MeetingProps["back"];
  onRejoin: () => void;
}) {
  const copy = LEFT[reason];
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-5 text-center">
      <h1 className="text-[2rem] leading-tight font-black tracking-[-0.03em]">
        {copy.title}
      </h1>
      <p className="text-muted">{copy.text}</p>
      <div className="grid gap-3">
        {reason !== "ended" && (
          <button
            type="button"
            onClick={onRejoin}
            className="btn btn-primary h-12 w-full"
          >
            Volver a entrar
          </button>
        )}
        {back ? (
          <Link
            href={back.href}
            className={`btn h-12 w-full ${reason === "ended" ? "btn-primary" : "btn-ghost"}`}
          >
            {back.label}
          </Link>
        ) : (
          <Link href="/" className="btn btn-ghost h-12 w-full">
            Conocer ADN Music
          </Link>
        )}
      </div>
    </main>
  );
}

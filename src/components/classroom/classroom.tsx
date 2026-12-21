"use client";

import "@livekit/components-styles";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LiveKitRoom } from "@livekit/components-react";
import { DisconnectReason } from "livekit-client";
import { toast } from "sonner";
import {
  endClassroom,
  joinClassroom,
  leaveClassroom,
  muteInClassroom,
  removeFromClassroom,
} from "@/lib/classroom-actions";
import type { RoomKit } from "./kit";
import { Lobby, type Choices } from "./lobby";
import { roomOptionsFor } from "./options";
import { RoomView } from "./room-view";

export type ClassroomProps = {
  sessionId: string;
  title: string;
  subtitle: string;
  startsAt: string;
  endsAt: string;
  me: { id: string; name: string };
  teacherId: string | null;
  isTeacher: boolean;
  backHref: string;
};

type Phase =
  | { at: "lobby" }
  | { at: "room"; token: string; url: string; choices: Choices }
  | { at: "left"; reason: "self" | "removed" | "ended" | "lost" };

export const STORE = "adn-aula-dispositivos";

/** Recuerda la última elección de cámara, micrófono y modo instrumento en este navegador. */
export function saved(): Choices {
  const base: Choices = { cam: true, mic: true, instrument: false };
  if (typeof window === "undefined") return base;
  try {
    return {
      ...base,
      ...(JSON.parse(localStorage.getItem(STORE) ?? "{}") as Partial<Choices>),
    };
  } catch {
    return base;
  }
}

/**
 * Aula virtual de una clase: sala de espera (vista previa) → aula en vivo → pantalla de salida.
 * El pase de entrada lo firma el servidor, que también revisa la hora y registra la asistencia.
 */
export function Classroom(props: ClassroomProps) {
  const [phase, setPhase] = useState<Phase>({ at: "lobby" });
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
      const res = await joinClassroom(props.sessionId).catch(() => ({
        ok: false as const,
        message: "No pudimos conectar con el aula. Revisa tu internet.",
      }));
      setJoining(false);
      if (!res.ok) return setError(res.message);
      setPhase({ at: "room", token: res.token, url: res.url, choices });
    },
    [props.sessionId],
  );

  // Al cerrar la pestaña, avisa la salida para sumar los minutos del estudiante.
  useEffect(() => {
    if (phase.at !== "room" || props.isTeacher) return;
    const bye = () => navigator.sendBeacon(`/aula/${props.sessionId}/salir`);
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, [phase.at, props.isTeacher, props.sessionId]);

  const onDisconnected = useCallback(
    (reason?: DisconnectReason) => {
      if (!props.isTeacher)
        void leaveClassroom(props.sessionId).catch(() => {});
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
    },
    [props.isTeacher, props.sessionId],
  );

  if (phase.at === "lobby") {
    return (
      <Lobby
        name={props.me.name}
        title={props.title}
        subtitle={props.subtitle}
        joining={joining}
        error={error}
        initial={initial}
        onJoin={join}
      />
    );
  }

  if (phase.at === "left")
    return (
      <Left
        reason={phase.reason}
        backHref={props.backHref}
        onRejoin={() => setPhase({ at: "lobby" })}
      />
    );

  return (
    <LiveRoom
      {...props}
      token={phase.token}
      url={phase.url}
      choices={phase.choices}
      onDisconnected={onDisconnected}
    />
  );
}

function LiveRoom({
  token,
  url,
  choices,
  onDisconnected,
  ...props
}: ClassroomProps & {
  token: string;
  url: string;
  choices: Choices;
  onDisconnected: (r?: DisconnectReason) => void;
}) {
  // Las opciones se fijan al entrar: si cambiaran, LiveKit reconectaría la sala.
  const options = useMemo(() => roomOptionsFor(choices), [choices]);
  const { sessionId } = props;
  const kit = useMemo<RoomKit>(
    () => ({
      words: {
        place: "aula",
        host: "Maestro",
        member: "Estudiante",
        end: "Terminar la clase para todos",
        endConfirm:
          "¿Terminar la clase para todos? Se cerrará el aula y la clase quedará marcada como dada.",
        chatEmpty:
          "Los mensajes de la clase aparecen aquí. Solo los ven quienes están en el aula.",
      },
      mute: (identity) => muteInClassroom(sessionId, identity),
      remove: (identity) => removeFromClassroom(sessionId, identity),
      end: () => endClassroom(sessionId),
    }),
    [sessionId],
  );

  return (
    <LiveKitRoom
      serverUrl={url}
      token={token}
      connect
      audio={choices.mic}
      video={choices.cam}
      options={options}
      onDisconnected={onDisconnected}
      onError={(e) => toast.error(e.message || "Hubo un problema con el aula.")}
      onMediaDeviceFailure={() =>
        toast.error(
          "No pudimos usar tu cámara o micrófono. Revisa los permisos del navegador.",
        )
      }
      data-lk-theme="default"
      className="adn-classroom h-dvh"
    >
      <RoomView
        title={props.title}
        subtitle={props.subtitle}
        startsAt={props.startsAt}
        endsAt={props.endsAt}
        me={props.me}
        teacherId={props.teacherId}
        isTeacher={props.isTeacher}
        instrumentAtJoin={choices.instrument}
        kit={kit}
      />
    </LiveKitRoom>
  );
}

const LEFT_COPY = {
  self: {
    title: "Saliste del aula",
    text: "Puedes volver a entrar mientras la clase siga abierta.",
  },
  removed: {
    title: "El maestro te sacó del aula",
    text: "Si fue un error, puedes volver a entrar o escribirle a tu maestro.",
  },
  ended: {
    title: "La clase terminó",
    text: "El maestro cerró el aula. ¡Nos vemos en la próxima clase!",
  },
  lost: {
    title: "Se cortó la conexión",
    text: "Revisa tu internet y vuelve a entrar.",
  },
};

function Left({
  reason,
  backHref,
  onRejoin,
}: {
  reason: keyof typeof LEFT_COPY;
  backHref: string;
  onRejoin: () => void;
}) {
  const copy = LEFT_COPY[reason];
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
        <Link
          href={backHref}
          className={`btn h-12 w-full ${reason === "ended" ? "btn-primary" : "btn-ghost"}`}
        >
          Ir a mi calendario
        </Link>
      </div>
    </main>
  );
}

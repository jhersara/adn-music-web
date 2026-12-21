import "server-only";

import {
  AccessToken,
  RoomServiceClient,
  TrackSource,
} from "livekit-server-sdk";

/**
 * LiveKit: el servidor de video de las aulas virtuales.
 * Las tres variables van en Vercel (nunca con NEXT_PUBLIC_): la URL del proyecto (wss://…)
 * y la llave y el secreto con que el sitio firma los pases de entrada.
 */
const URL = process.env.LIVEKIT_URL ?? "";
const KEY = process.env.LIVEKIT_API_KEY ?? "";
const SECRET = process.env.LIVEKIT_API_SECRET ?? "";

export const livekitReady = () => Boolean(URL && KEY && SECRET);
export const livekitUrl = () => URL;

/** Nombre de la sala en LiveKit para una clase. */
export const roomName = (sessionId: string) => `clase-${sessionId}`;

/**
 * Pase de entrada (JWT) para una persona en el aula de una clase. Dura poco: LiveKit lo renueva solo
 * mientras la persona sigue conectada, y para volver a entrar hay que pedir otro (con los mismos permisos).
 */
export async function classroomToken(opts: {
  sessionId: string;
  userId: string;
  name: string;
  teacher: boolean;
}) {
  const at = new AccessToken(KEY, SECRET, {
    identity: opts.userId,
    name: opts.name,
    ttl: "15m",
    metadata: JSON.stringify({ role: opts.teacher ? "teacher" : "student" }),
  });
  at.addGrant({
    room: roomName(opts.sessionId),
    roomJoin: true,
    canSubscribe: true,
    canPublish: true,
    canPublishData: true,
    canPublishSources: [
      TrackSource.CAMERA,
      TrackSource.MICROPHONE,
      TrackSource.SCREEN_SHARE,
      TrackSource.SCREEN_SHARE_AUDIO,
    ],
    // Nadie cambia su nombre ni sus datos desde el navegador.
    canUpdateOwnMetadata: false,
  });
  return at.toJwt();
}

let service: RoomServiceClient | null = null;
/** Cliente de administración de salas (silenciar, sacar, cerrar). Solo para el servidor. */
export function rooms() {
  service ??= new RoomServiceClient(URL.replace(/^ws/, "http"), KEY, SECRET);
  return service;
}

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

/** Nombre de la sala en LiveKit para una sala de reunión del administrador. */
export const meetingRoomName = (roomId: string) => `reunion-${roomId}`;

/** Papel de cada persona en la sala; viaja en los datos (metadata) del participante. */
export type LiveRole = "teacher" | "student" | "host" | "member" | "guest";
export type LiveMeta = { role: LiveRole; waiting?: boolean };

const SOURCES = [
  TrackSource.CAMERA,
  TrackSource.MICROPHONE,
  TrackSource.SCREEN_SHARE,
  TrackSource.SCREEN_SHARE_AUDIO,
];

/** Permisos de quien ya está dentro: ver, escuchar, hablar, mostrar su pantalla y escribir en el chat. */
export const insidePermission = {
  canSubscribe: true,
  canPublish: true,
  canPublishData: true,
  canPublishSources: SOURCES,
  canUpdateMetadata: false,
};

/**
 * Pase de entrada (JWT) a una sala. Dura poco: LiveKit lo renueva solo mientras la persona sigue
 * conectada, y para volver a entrar hay que pedir otro. Quien espera aprobación entra sin ver, oír ni
 * hablar hasta que el anfitrión lo admite (el servidor le cambia los permisos).
 */
export async function liveToken(opts: {
  room: string;
  identity: string;
  name: string;
  role: LiveRole;
  waiting?: boolean;
}) {
  const meta: LiveMeta = {
    role: opts.role,
    ...(opts.waiting ? { waiting: true } : {}),
  };
  const at = new AccessToken(KEY, SECRET, {
    identity: opts.identity,
    name: opts.name,
    ttl: "15m",
    metadata: JSON.stringify(meta),
  });
  at.addGrant({
    room: opts.room,
    roomJoin: true,
    canSubscribe: !opts.waiting,
    canPublish: !opts.waiting,
    canPublishData: !opts.waiting,
    canPublishSources: opts.waiting ? [] : SOURCES,
    // Nadie cambia su nombre ni sus datos desde el navegador.
    canUpdateOwnMetadata: false,
  });
  return at.toJwt();
}

/** Pase de entrada al aula de una clase. */
export const classroomToken = (opts: {
  sessionId: string;
  userId: string;
  name: string;
  teacher: boolean;
}) =>
  liveToken({
    room: roomName(opts.sessionId),
    identity: opts.userId,
    name: opts.name,
    role: opts.teacher ? "teacher" : "student",
  });

let service: RoomServiceClient | null = null;
/** Cliente de administración de salas (silenciar, sacar, cerrar). Solo para el servidor. */
export function rooms() {
  service ??= new RoomServiceClient(URL.replace(/^ws/, "http"), KEY, SECRET);
  return service;
}

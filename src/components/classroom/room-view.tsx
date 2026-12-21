"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CarouselLayout,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  StartAudio,
  TrackToggle,
  useChat,
  useConnectionState,
  useDataChannel,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
} from "@livekit/components-react";
import { ConnectionState, RoomEvent, Track } from "livekit-client";
import {
  Guitar,
  Hand,
  LogOut,
  MessageCircle,
  Mic,
  MicOff,
  Send,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  endClassroom,
  muteInClassroom,
  removeFromClassroom,
} from "@/lib/classroom-actions";
import { captureFor, publishFor } from "./audio";
import type { ClassroomProps } from "./classroom";

type Props = Omit<ClassroomProps, "backHref"> & { instrumentAtJoin: boolean };
type Panel = "chat" | "people" | null;

const HAND_TOPIC = "mano";
const enc = new TextEncoder();
const dec = new TextDecoder();
const nowMs = () => Date.now();

export function RoomView(props: Props) {
  const [panel, setPanel] = useState<Panel>(null);
  const [hands, setHands] = useState<Record<string, boolean>>({});
  const [seen, setSeen] = useState(0);
  const { chatMessages } = useChat();
  const state = useConnectionState();
  const { localParticipant } = useLocalParticipant();

  // Manos levantadas: cada estudiante avisa por el canal de datos; quien sale, la baja.
  const { send: sendHand } = useDataChannel(HAND_TOPIC, (msg) => {
    const identity = msg.from?.identity;
    if (!identity) return;
    const up = dec.decode(msg.payload) === "1";
    setHands((h) => ({ ...h, [identity]: up }));
    if (up && props.isTeacher)
      toast(`${msg.from?.name || "Un estudiante"} levantó la mano`);
  });
  const room = useRoomContext();
  useEffect(() => {
    const gone = (p: { identity: string }) =>
      setHands((h) => ({ ...h, [p.identity]: false }));
    room.on(RoomEvent.ParticipantDisconnected, gone);
    return () => {
      room.off(RoomEvent.ParticipantDisconnected, gone);
    };
  }, [room]);

  const myHand = Boolean(hands[localParticipant.identity]);
  const toggleHand = () => {
    const up = !myHand;
    setHands((h) => ({ ...h, [localParticipant.identity]: up }));
    void sendHand(enc.encode(up ? "1" : "0"), { reliable: true });
  };

  const unread = panel === "chat" ? 0 : Math.max(0, chatMessages.length - seen);
  // Al cerrar el chat, lo que había queda como leído.
  const choose = (next: Panel) => {
    if (panel === "chat") setSeen(chatMessages.length);
    setPanel(next);
  };

  return (
    <div className="grid h-dvh grid-rows-[auto_1fr_auto] bg-ink text-paper">
      <TopBar {...props} />
      {state === ConnectionState.Reconnecting && (
        <p
          role="status"
          className="absolute inset-x-0 top-16 z-20 mx-auto w-fit rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-on-brand"
        >
          Reconectando…
        </p>
      )}

      <div className="relative flex min-h-0 gap-3 px-3 pb-3 md:px-4">
        <div className="min-h-0 min-w-0 flex-1">
          <Stage teacherId={props.teacherId} hands={hands} />
        </div>
        {panel && (
          <aside
            className="fixed inset-x-0 bottom-0 z-30 flex max-h-[75dvh] flex-col rounded-t-3xl border border-line bg-surface md:static md:z-auto md:max-h-none md:w-[22rem] md:rounded-3xl"
            aria-label={panel === "chat" ? "Chat de la clase" : "Participantes"}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="font-black">
                {panel === "chat" ? "Chat" : "Participantes"}
              </h2>
              <button
                type="button"
                onClick={() => choose(null)}
                className="grid size-9 place-items-center rounded-full hover:bg-surface-3"
                aria-label="Cerrar panel"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {panel === "chat" ? (
              <ChatPanel />
            ) : (
              <PeoplePanel {...props} hands={hands} />
            )}
          </aside>
        )}
      </div>

      <Controls
        isTeacher={props.isTeacher}
        instrumentAtJoin={props.instrumentAtJoin}
        panel={panel}
        setPanel={choose}
        unread={unread}
        hand={myHand}
        onHand={toggleHand}
        raised={Object.values(hands).filter(Boolean).length}
      />
      <RoomAudioRenderer />
      <StartAudio
        label="Toca para activar el sonido de la clase"
        className="btn btn-primary fixed bottom-24 left-1/2 z-40 -translate-x-1/2"
      />
    </div>
  );
}

/* ── Barra superior ─────────────────────────────────────────────────────────────────────── */

function TopBar({ title, subtitle, startsAt, endsAt }: Props) {
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    const t = setInterval(() => setNow(nowMs()), 15_000);
    return () => clearInterval(t);
  }, []);
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  const mins = (ms: number) => Math.max(1, Math.round(ms / 60_000));
  const status =
    now < start
      ? `Empieza en ${mins(start - now)} min`
      : now < end
        ? `Quedan ${mins(end - now)} min`
        : "Tiempo cumplido";
  return (
    <header className="flex items-center gap-3 px-4 py-3 md:px-5">
      <span className="flex items-center gap-2 rounded-full bg-danger/15 px-3 py-1 text-xs font-bold tracking-wide text-danger uppercase">
        <span
          className="size-2 animate-pulse rounded-full bg-danger"
          aria-hidden="true"
        />{" "}
        En vivo
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-black">{title}</h1>
        <p className="truncate text-sm text-muted">{subtitle}</p>
      </div>
      <span className="hidden shrink-0 text-sm font-bold text-muted tabular-nums sm:block">
        {status}
      </span>
    </header>
  );
}

/* ── Escenario: cuadrícula, o pantalla compartida al frente ─────────────────────────────── */

function Stage({
  teacherId,
  hands,
}: {
  teacherId: string | null;
  hands: Record<string, boolean>;
}) {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { updateOnlyOn: [RoomEvent.ActiveSpeakersChanged], onlySubscribed: false },
  );
  // El maestro primero; después, quien levantó la mano.
  const sorted = useMemo(
    () =>
      [...tracks].sort((a, b) => {
        const rank = (t: (typeof tracks)[number]) =>
          t.participant.identity === teacherId
            ? 0
            : hands[t.participant.identity]
              ? 1
              : 2;
        return rank(a) - rank(b);
      }),
    [tracks, teacherId, hands],
  );
  const screen = sorted.find((t) => t.source === Track.Source.ScreenShare);

  if (screen) {
    const others = sorted.filter((t) => t !== screen);
    return (
      <div className="flex h-full min-h-0 flex-col gap-3 lg:flex-row">
        <div className="min-h-0 flex-1 overflow-hidden rounded-3xl">
          <ParticipantTile trackRef={screen} className="h-full" />
        </div>
        <CarouselLayout
          tracks={others}
          className="h-28 shrink-0 lg:h-auto lg:w-60"
        >
          <ParticipantTile />
        </CarouselLayout>
      </div>
    );
  }
  return (
    <GridLayout tracks={sorted} className="h-full">
      <ParticipantTile />
    </GridLayout>
  );
}

/* ── Controles ─────────────────────────────────────────────────────────────────────────── */

function Controls({
  isTeacher,
  instrumentAtJoin,
  panel,
  setPanel,
  unread,
  hand,
  onHand,
  raised,
}: {
  isTeacher: boolean;
  instrumentAtJoin: boolean;
  panel: Panel;
  setPanel: (p: Panel) => void;
  unread: number;
  hand: boolean;
  onHand: () => void;
  raised: number;
}) {
  const room = useRoomContext();
  const [instrument, setInstrument] = useState(instrumentAtJoin);
  const [busy, setBusy] = useState(false);
  // Compartir pantalla no existe en los celulares: el botón solo aparece donde se puede.
  const [canShare] = useState(
    () =>
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getDisplayMedia),
  );

  // Cambia el modo del micrófono sin salir: vuelve a publicarlo con las nuevas opciones.
  const switchInstrument = async () => {
    const next = !instrument;
    setBusy(true);
    try {
      const lp = room.localParticipant;
      const pub = lp.getTrackPublication(Track.Source.Microphone);
      const wasOn = lp.isMicrophoneEnabled;
      if (pub?.track) await lp.unpublishTrack(pub.track, true);
      if (wasOn)
        await lp.setMicrophoneEnabled(
          true,
          { ...room.options.audioCaptureDefaults, ...captureFor(next) },
          publishFor(next),
        );
      setInstrument(next);
      toast(
        next
          ? "Modo instrumento activado: tu sonido va sin filtros."
          : "Modo voz activado.",
      );
    } catch {
      toast.error("No pudimos cambiar el modo del micrófono.");
    } finally {
      setBusy(false);
    }
  };

  // Forma común; el color va aparte para que no choquen dos fondos en el mismo botón.
  const btn =
    "flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border px-3 text-sm font-bold transition-colors md:h-12 md:min-w-12 md:px-4";
  const idle = "border-line-strong bg-surface-2 hover:bg-surface-3";
  const on = "border-brand bg-brand-soft text-paper";
  const tone = (active: boolean) => `${btn} ${active ? on : idle}`;
  const lkToggle = `${btn} ${idle} data-[lk-enabled=false]:border-danger/40 data-[lk-enabled=false]:bg-danger/15 [&_svg]:size-5`;

  return (
    <nav
      aria-label="Controles del aula"
      className="flex flex-wrap items-center justify-center gap-1.5 border-t border-line px-3 py-3 md:gap-3"
    >
      <TrackToggle
        source={Track.Source.Microphone}
        captureOptions={{
          ...room.options.audioCaptureDefaults,
          ...captureFor(instrument),
        }}
        publishOptions={publishFor(instrument)}
        className={lkToggle}
      >
        <span className="sr-only xl:not-sr-only">Micrófono</span>
      </TrackToggle>
      <TrackToggle source={Track.Source.Camera} className={lkToggle}>
        <span className="sr-only xl:not-sr-only">Cámara</span>
      </TrackToggle>
      {canShare && (
        <TrackToggle
          source={Track.Source.ScreenShare}
          captureOptions={{ audio: true, selfBrowserSurface: "exclude" }}
          className={`${lkToggle} data-[lk-enabled=true]:border-brand data-[lk-enabled=true]:bg-brand-soft`}
        >
          <span className="sr-only xl:not-sr-only">Compartir pantalla</span>
        </TrackToggle>
      )}
      <button
        type="button"
        onClick={switchInstrument}
        disabled={busy}
        aria-pressed={instrument}
        className={tone(instrument)}
        title="Modo instrumento: sonido sin filtros, en estéreo"
      >
        <Guitar size={20} aria-hidden="true" />
        <span className="sr-only xl:not-sr-only">
          {instrument ? "Instrumento" : "Voz"}
        </span>
      </button>
      {!isTeacher && (
        <button
          type="button"
          onClick={onHand}
          aria-pressed={hand}
          className={tone(hand)}
        >
          <Hand size={20} aria-hidden="true" />
          <span className="sr-only xl:not-sr-only">
            {hand ? "Bajar la mano" : "Levantar la mano"}
          </span>
        </button>
      )}
      <button
        type="button"
        onClick={() => setPanel(panel === "chat" ? null : "chat")}
        aria-pressed={panel === "chat"}
        className={`${tone(panel === "chat")} relative`}
      >
        <MessageCircle size={20} aria-hidden="true" />
        <span className="sr-only xl:not-sr-only">Chat</span>
        {unread > 0 && <Badge n={unread} label="mensajes nuevos" />}
      </button>
      <button
        type="button"
        onClick={() => setPanel(panel === "people" ? null : "people")}
        aria-pressed={panel === "people"}
        className={`${tone(panel === "people")} relative`}
      >
        <Users size={20} aria-hidden="true" />
        <span className="sr-only xl:not-sr-only">Participantes</span>
        {isTeacher && raised > 0 && (
          <Badge n={raised} label="manos levantadas" />
        )}
      </button>
      <button
        type="button"
        onClick={() => void room.disconnect()}
        className={`${btn} border-danger bg-danger text-ink hover:bg-danger/85`}
      >
        <LogOut size={20} aria-hidden="true" />
        <span className="sr-only xl:not-sr-only">Salir</span>
      </button>
    </nav>
  );
}

function Badge({ n, label }: { n: number; label: string }) {
  return (
    <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-black text-on-brand">
      {n > 9 ? "9+" : n}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

/* ── Chat ──────────────────────────────────────────────────────────────────────────────── */

function ChatPanel() {
  const { chatMessages, send, isSending } = useChat();
  const [text, setText] = useState("");
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [chatMessages.length]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = text.trim().slice(0, 500);
    if (!msg) return;
    setText("");
    await send(msg).catch(() => toast.error("No se pudo enviar el mensaje."));
  };

  return (
    <>
      <ol
        ref={list}
        className="grid min-h-40 flex-1 content-start gap-3 overflow-y-auto px-4 py-4"
        aria-live="polite"
      >
        {chatMessages.length === 0 && (
          <li className="text-sm text-muted">
            Los mensajes de la clase aparecen aquí. Solo los ven quienes están
            en el aula.
          </li>
        )}
        {chatMessages.map((m) => (
          <li key={m.id} className="grid gap-0.5">
            <span className="text-xs font-bold text-muted">
              {m.from?.isLocal ? "Tú" : m.from?.name || "Participante"} ·{" "}
              {new Intl.DateTimeFormat("es-CO", {
                hour: "numeric",
                minute: "2-digit",
              }).format(m.timestamp)}
            </span>
            <span className="text-sm break-words whitespace-pre-wrap">
              {m.message}
            </span>
          </li>
        ))}
      </ol>
      <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
        <label className="sr-only" htmlFor="chat-text">
          Mensaje
        </label>
        <input
          id="chat-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          autoComplete="off"
          placeholder="Escribe un mensaje"
          className="h-11 min-w-0 flex-1 rounded-full border border-line-strong bg-ink-soft px-4 text-sm focus:border-brand focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSending || !text.trim()}
          className="grid size-11 place-items-center rounded-full bg-brand text-on-brand disabled:opacity-50"
          aria-label="Enviar"
        >
          <Send size={18} aria-hidden="true" />
        </button>
      </form>
    </>
  );
}

/* ── Participantes (y moderación del maestro) ──────────────────────────────────────────── */

function PeoplePanel({
  sessionId,
  teacherId,
  isTeacher,
  hands,
}: Props & { hands: Record<string, boolean> }) {
  const people = useParticipants();
  const [pending, setPending] = useState<string | null>(null);

  const run = async (
    key: string,
    fn: () => Promise<{ ok: boolean; message: string }>,
  ) => {
    setPending(key);
    const res = await fn().catch(() => ({
      ok: false,
      message: "No se pudo completar. Inténtalo de nuevo.",
    }));
    setPending(null);
    if (res.ok) toast.success(res.message);
    else toast.error(res.message);
  };

  const sorted = [...people].sort((a, b) => {
    const rank = (p: (typeof people)[number]) =>
      p.identity === teacherId ? 0 : hands[p.identity] ? 1 : 2;
    return rank(a) - rank(b) || (a.name ?? "").localeCompare(b.name ?? "");
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {isTeacher && (
        <div className="border-b border-line p-3">
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => run("all", () => muteInClassroom(sessionId))}
            className="btn btn-ghost btn-sm w-full"
          >
            <MicOff size={16} aria-hidden="true" /> Silenciar a todos
          </button>
        </div>
      )}
      <ul className="grid flex-1 content-start gap-1 overflow-y-auto p-2">
        {sorted.map((p) => {
          const teacher = p.identity === teacherId;
          return (
            <li
              key={p.identity}
              className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-surface-2"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-sm font-black uppercase">
                {(p.name || "?").slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">
                  {p.name || "Participante"}
                  {p.isLocal && (
                    <span className="font-normal text-muted"> (tú)</span>
                  )}
                </span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  {teacher ? "Maestro" : "Estudiante"}
                  {hands[p.identity] && (
                    <span className="flex items-center gap-1 font-bold text-brand">
                      <Hand size={12} aria-hidden="true" /> Mano levantada
                    </span>
                  )}
                </span>
              </span>
              {p.isMicrophoneEnabled ? (
                <Mic
                  size={16}
                  className="text-muted"
                  aria-label="Micrófono encendido"
                />
              ) : (
                <MicOff
                  size={16}
                  className="text-danger"
                  aria-label="Micrófono apagado"
                />
              )}
              {isTeacher && !p.isLocal && !teacher && (
                <span className="flex gap-1">
                  {p.isMicrophoneEnabled && (
                    <button
                      type="button"
                      disabled={pending !== null}
                      onClick={() =>
                        run(`mute-${p.identity}`, () =>
                          muteInClassroom(sessionId, p.identity),
                        )
                      }
                      className="rounded-full px-2.5 py-1 text-xs font-bold hover:bg-surface-3"
                    >
                      Silenciar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={pending !== null}
                    onClick={() => {
                      if (
                        confirm(
                          `¿Sacar a ${p.name || "este participante"} del aula?`,
                        )
                      )
                        void run(`rm-${p.identity}`, () =>
                          removeFromClassroom(sessionId, p.identity),
                        );
                    }}
                    className="rounded-full px-2.5 py-1 text-xs font-bold text-danger hover:bg-danger/15"
                  >
                    Sacar
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {isTeacher && (
        <div className="border-t border-line p-3">
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => {
              if (
                confirm(
                  "¿Terminar la clase para todos? Se cerrará el aula y la clase quedará marcada como dada.",
                )
              )
                void run("end", () => endClassroom(sessionId));
            }}
            className="btn btn-sm w-full border border-danger/50 text-danger hover:bg-danger/15"
          >
            Terminar la clase para todos
          </button>
        </div>
      )}
    </div>
  );
}

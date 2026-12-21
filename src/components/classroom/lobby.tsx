"use client";

import { useEffect, useRef, useState } from "react";
import {
  createLocalTracks,
  type LocalAudioTrack,
  type LocalVideoTrack,
  Track,
} from "livekit-client";
import { Guitar, Mic, MicOff, Video, VideoOff } from "lucide-react";
import { captureFor } from "./audio";

export type Choices = {
  cam: boolean;
  mic: boolean;
  videoId?: string;
  audioId?: string;
  instrument: boolean;
};

type Props = {
  name: string;
  title: string;
  subtitle: string;
  joining: boolean;
  error: string | null;
  initial: Choices;
  onJoin: (c: Choices) => void;
  /** Rótulo sobre el título y texto del botón (por defecto, los del aula). */
  eyebrow?: string;
  cta?: string;
};

/**
 * Antes de entrar: vista previa de la cámara, nivel del micrófono, elección de dispositivos y modo
 * instrumento. Nada se transmite hasta que la persona toca «Entrar al aula».
 */
export function Lobby({
  name,
  title,
  subtitle,
  joining,
  error,
  initial,
  onJoin,
  eyebrow = "Aula virtual",
  cta = "Entrar al aula",
}: Props) {
  const [c, setC] = useState<Choices>(initial);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Vista previa: crea las pistas locales con lo elegido y las suelta al cambiar o salir.
  useEffect(() => {
    if (!c.cam && !c.mic) return;
    let cancelled = false;
    let tracks: (LocalAudioTrack | LocalVideoTrack)[] = [];
    let raf = 0;
    let ctx: AudioContext | null = null;

    createLocalTracks({
      video: c.cam ? { deviceId: c.videoId } : false,
      audio: c.mic
        ? { deviceId: c.audioId, ...captureFor(c.instrument) }
        : false,
    })
      .then(async (created) => {
        if (cancelled) return created.forEach((t) => t.stop());
        tracks = created as (LocalAudioTrack | LocalVideoTrack)[];
        setProblem(null);
        const video = tracks.find((t) => t.kind === Track.Kind.Video);
        if (video && videoRef.current) video.attach(videoRef.current);
        const audio = tracks.find((t) => t.kind === Track.Kind.Audio);
        if (audio) {
          ctx = new AudioContext();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          ctx
            .createMediaStreamSource(new MediaStream([audio.mediaStreamTrack]))
            .connect(analyser);
          const data = new Uint8Array(analyser.fftSize);
          const tick = () => {
            analyser.getByteTimeDomainData(data);
            let peak = 0;
            for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
            setLevel(Math.min(1, peak / 64));
            raf = requestAnimationFrame(tick);
          };
          tick();
        }
        // Con permiso concedido, el navegador ya muestra los nombres de los dispositivos.
        setDevices(await navigator.mediaDevices.enumerateDevices());
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setProblem(
          e.name === "NotAllowedError"
            ? "El navegador bloqueó la cámara o el micrófono. Permite el acceso en el candado de la barra de direcciones y vuelve a intentarlo."
            : e.name === "NotFoundError"
              ? "No encontramos una cámara o un micrófono conectados."
              : e.name === "NotReadableError"
                ? "Otra aplicación está usando tu cámara o micrófono. Ciérrala y vuelve a intentarlo."
                : "No pudimos usar tu cámara o micrófono.",
        );
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ctx?.close().catch(() => {});
      tracks.forEach((t) => t.stop());
      setLevel(0);
    };
  }, [c.cam, c.mic, c.videoId, c.audioId, c.instrument]);

  const cams = devices.filter((d) => d.kind === "videoinput" && d.deviceId);
  const mics = devices.filter((d) => d.kind === "audioinput" && d.deviceId);
  const set = (patch: Partial<Choices>) =>
    setC((prev) => ({ ...prev, ...patch }));

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl content-center gap-8 px-5 py-10 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
      <div className="grid gap-3">
        <div className="relative aspect-video overflow-hidden rounded-3xl border border-line bg-surface">
          {c.cam && !problem ? (
            <video
              ref={videoRef}
              muted
              playsInline
              className="size-full -scale-x-100 object-cover"
            />
          ) : (
            <div className="grid size-full place-items-center">
              <span className="grid size-24 place-items-center rounded-full bg-surface-3 text-3xl font-black uppercase">
                {name.slice(0, 1)}
              </span>
            </div>
          )}
          <span className="absolute bottom-3 left-3 rounded-full bg-ink/70 px-3 py-1 text-sm font-bold backdrop-blur">
            {name}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => set({ mic: !c.mic })}
            aria-pressed={c.mic}
            className={toggle(c.mic)}
          >
            {c.mic ? (
              <Mic size={18} aria-hidden="true" />
            ) : (
              <MicOff size={18} aria-hidden="true" />
            )}
            {c.mic ? "Micrófono" : "Micrófono apagado"}
          </button>
          <button
            type="button"
            onClick={() => set({ cam: !c.cam })}
            aria-pressed={c.cam}
            className={toggle(c.cam)}
          >
            {c.cam ? (
              <Video size={18} aria-hidden="true" />
            ) : (
              <VideoOff size={18} aria-hidden="true" />
            )}
            {c.cam ? "Cámara" : "Cámara apagada"}
          </button>
          {c.mic && (
            <span
              className="ml-auto flex h-2 w-28 overflow-hidden rounded-full bg-surface-3"
              aria-label="Nivel del micrófono"
              role="meter"
              aria-valuenow={Math.round(level * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span
                className="bg-success transition-[width] duration-75"
                style={{ width: `${Math.round(level * 100)}%` }}
              />
            </span>
          )}
        </div>
        {problem && (
          <p
            role="alert"
            className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm"
          >
            {problem}
          </p>
        )}
      </div>

      <div className="grid content-center gap-6">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.05] font-black tracking-[-0.03em]">
            {title}
          </h1>
          <p className="mt-2 text-muted">{subtitle}</p>
        </div>

        <div className="grid gap-3">
          {cams.length > 1 && (
            <Select
              label="Cámara"
              value={c.videoId ?? ""}
              onChange={(v) => set({ videoId: v || undefined })}
              options={cams}
            />
          )}
          {mics.length > 1 && (
            <Select
              label="Micrófono"
              value={c.audioId ?? ""}
              onChange={(v) => set({ audioId: v || undefined })}
              options={mics}
            />
          )}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface p-4">
            <input
              type="checkbox"
              checked={c.instrument}
              onChange={(e) => set({ instrument: e.target.checked })}
              className="mt-1 size-4 accent-brand"
            />
            <span className="grid gap-1">
              <span className="flex items-center gap-2 font-bold">
                <Guitar size={16} aria-hidden="true" /> Modo instrumento
              </span>
              <span className="text-sm text-muted">
                Envía tu sonido tal cual, en estéreo y alta calidad, sin filtros
                de ruido. Úsalo al cantar o tocar, mejor con audífonos para que
                no haya eco.
              </span>
            </span>
          </label>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm"
          >
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={joining}
          onClick={() => onJoin(c)}
          className="btn btn-primary h-13 w-full text-[15px] disabled:opacity-60"
        >
          {joining ? "Entrando…" : cta}
        </button>
      </div>
    </main>
  );
}

const toggle = (on: boolean) =>
  `btn btn-sm h-11 gap-2 rounded-full border ${on ? "border-line-strong bg-surface-2" : "border-danger/40 bg-danger/15 text-paper"}`;

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: MediaDeviceInfo[];
}) {
  return (
    <label className="grid gap-1.5 text-sm font-bold">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-xl border border-line-strong bg-ink-soft px-3 font-normal text-paper focus:border-brand focus:outline-none"
      >
        <option value="">Predeterminado del sistema</option>
        {options.map((d) => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label || "Dispositivo sin nombre"}
          </option>
        ))}
      </select>
    </label>
  );
}

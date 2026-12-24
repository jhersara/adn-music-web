"use client";

import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

const BEAT = 15_000;
/** Si el reproductor no responde en este tiempo, se cuenta con la página a la vista. */
const PLAYER_TIMEOUT = 8_000;
const PLAYERS = [
  "https://www.youtube-nocookie.com",
  "https://www.youtube.com",
  "https://player.vimeo.com",
];

type Options = {
  needed: number;
  spent: number;
  mode: "player" | "reading" | "outside";
};

/** Avisa cuándo el video o el audio de la lección está sonando. null = el reproductor no lo dice. */
function watchPlayer(onChange: (playing: boolean) => void) {
  const frame = document.querySelector<HTMLIFrameElement>(
    "[data-lesson-player] iframe",
  );
  const stop = new AbortController();
  const { signal } = stop;
  if (!frame) {
    const media = document.querySelector<HTMLMediaElement>(
      "article video, article audio",
    );
    media?.addEventListener("playing", () => onChange(true), { signal });
    for (const e of ["pause", "ended", "waiting"])
      media?.addEventListener(e, () => onChange(false), { signal });
    if (media && !media.paused) onChange(true);
    return { stop: () => stop.abort(), answered: () => Boolean(media) };
  }

  const origin = new URL(frame.src).origin;
  const vimeo = origin === "https://player.vimeo.com";
  const send = (msg: object) =>
    frame.contentWindow?.postMessage(JSON.stringify(msg), origin);
  let answered = false;
  const hello = () => {
    if (vimeo)
      for (const value of ["play", "pause", "ended"])
        send({ method: "addEventListener", value });
    else send({ event: "listening", id: 1, channel: "widget" });
  };
  window.addEventListener(
    "message",
    (e) => {
      if (e.source !== frame.contentWindow || !PLAYERS.includes(e.origin))
        return;
      let data: {
        event?: string;
        method?: string;
        info?: { playerState?: number } | number;
      };
      try {
        data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (vimeo) {
        if (data.event === "ready") hello();
        if (data.event || data.method) answered = true;
        if (data.event === "play") onChange(true);
        if (data.event === "pause" || data.event === "ended") onChange(false);
        return;
      }
      if (data.event) answered = true;
      const state =
        data.event === "onStateChange"
          ? data.info
          : typeof data.info === "object"
            ? data.info?.playerState
            : undefined;
      if (typeof state === "number") onChange(state === 1);
    },
    { signal },
  );
  const retry = setInterval(() => (answered ? clearInterval(retry) : hello()), 500);
  signal.addEventListener("abort", () => clearInterval(retry));
  return { stop: () => stop.abort(), answered: () => answered };
}

/**
 * Cuenta el tiempo que el estudiante le dedica a la lección. El que vale lo lleva la base:
 * aquí solo se le avisa cada 15 segundos que sigue viéndola y se muestra cuánto falta.
 */
export function useLessonClock(lessonId: string, options: Options) {
  const { needed, mode } = options;
  const [spent, setSpent] = useState(options.spent);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const finished = spent >= needed;

  useEffect(() => {
    if (finished) return;
    const supabase = browserClient();
    let alive = true;
    let active = false;
    let base = options.spent;
    let since = 0;
    let lastBeat = 0;
    let busy = false;
    let playing = false;
    let fallback = mode !== "player";

    // count = false: empieza a contar desde ahora; lo anterior (en pausa) no suma.
    const beat = async (count: boolean) => {
      busy = true;
      lastBeat = Date.now();
      const { data, error } = await supabase.rpc("track_lesson_time", {
        p_lesson_id: lessonId,
        p_count: count,
      });
      busy = false;
      if (!alive) return;
      setFailed(Boolean(error));
      if (error) return;
      base = (data as { spent: number }).spent;
      since = Date.now();
      setSpent(base);
    };
    const sync = () => {
      const visible = document.visibilityState === "visible";
      const should =
        mode === "outside" ? true : fallback ? visible : playing;
      if (should === active) return;
      active = should;
      setRunning(active);
      since = Date.now();
      void beat(!active);
    };
    const player =
      mode === "player"
        ? watchPlayer((on) => {
            playing = on;
            sync();
          })
        : null;
    const timeout = setTimeout(() => {
      if (player && !player.answered()) {
        fallback = true;
        sync();
      }
    }, PLAYER_TIMEOUT);
    const tick = setInterval(() => {
      if (!active) return;
      const now = Date.now();
      const local = base + Math.floor((now - since) / 1000);
      // Nunca se da por cumplido con el reloj del navegador: falta que la base lo confirme.
      setSpent(Math.min(local, Math.max(base, needed - 1)));
      if (busy) return;
      if (
        now - lastBeat >= BEAT ||
        (local >= needed && now - lastBeat >= 1500)
      )
        void beat(true);
    }, 1000);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      alive = false;
      clearTimeout(timeout);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", sync);
      player?.stop();
      if (active) void beat(true);
    };
    // El tiempo inicial solo importa al abrir la lección.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, mode, needed, finished]);

  return { left: Math.max(0, needed - spent), running, failed };
}

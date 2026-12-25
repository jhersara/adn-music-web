"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { FileText, Loader2, Mic, Music, Paperclip, Square, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { submitAssignment } from "@/lib/student-actions";
import { browserClient } from "@/lib/supabase/browser";

const BUCKET = "assignment-submissions";
const MAX = 100 * 1024 * 1024;
const AUDIO = "audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,.m4a";
const VIDEO = "video/mp4,video/webm,video/quicktime,.mov";
const PHOTO = "image/jpeg,image/png,image/webp";
const DOCS = "application/pdf,.doc,.docx,.odt";

/** Qué botón ve y qué archivos se le ofrecen según el tipo de tarea. */
const PICK: Record<string, { label: string; accept: string; icon: typeof Paperclip }> = {
  voice: { label: "Subir un archivo", accept: AUDIO, icon: Paperclip },
  audio: { label: "Subir un archivo", accept: AUDIO, icon: Paperclip },
  video: { label: "Elegir video", accept: VIDEO, icon: Video },
  sheet_music: { label: "Elegir foto o PDF", accept: `application/pdf,${PHOTO}`, icon: Music },
  document: { label: "Elegir documento", accept: `${DOCS},${PHOTO}`, icon: FileText },
};
const ANY = { label: "Elegir archivo", accept: [DOCS, PHOTO, AUDIO, VIDEO].join(","), icon: Paperclip };

/** El mismo formato con el nombre que acepta el almacenamiento (los celulares lo escriben de varias formas). */
const STORED_AS: Record<string, string> = {
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/mp3": "audio/mpeg",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "video/quicktime": "video/mp4",
};

/** Nombre seguro para el almacenamiento: solo letras, números, punto, guion y guion bajo. */
function safeName(name: string) {
  const clean = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${Date.now()}-${clean.slice(-80) || "archivo"}`;
}

const noop = () => () => {};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Upload = { key: string; name: string; mime: string; size: number; play: string | null };

/**
 * Entrega de una tarea: texto, archivo y, si la tarea es de voz o audio, grabación desde el navegador.
 * El archivo sube directo al almacenamiento privado (carpeta del estudiante) y luego se registra la entrega.
 */
export function SubmissionForm({
  assignmentId,
  userId,
  type,
  defaultText = "",
  submitLabel,
  hasFile = false,
  recording,
  onRecording,
  onDirty,
  onSent,
  recordingArt,
}: {
  assignmentId: string;
  userId: string;
  type: string;
  defaultText?: string;
  submitLabel: string;
  /** Si ya había entregado un archivo, que se conserva mientras no suba otro. */
  hasFile?: boolean;
  recording: boolean;
  onRecording: (on: boolean) => void;
  /** Avisa si hay algo sin entregar que se perdería al salir. */
  onDirty: (dirty: boolean) => void;
  onSent: () => void;
  /** Lo que acompaña al reloj mientras graba. */
  recordingArt?: ReactNode;
}) {
  const [file, setFile] = useState<Upload | null>(null);
  const [text, setText] = useState(defaultText);
  const [drop, setDrop] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [secs, setSecs] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const gone = useRef(false);
  const [, run, pending] = useActionState(async (prev: Parameters<typeof submitAssignment>[0], fd: FormData) => {
    const result = await submitAssignment(prev, fd);
    // El aviso sale desde aquí: al entregar, este formulario desaparece de la pantalla.
    if (result?.ok) {
      setFile(null);
      toast.success(result.message);
      onSent();
    } else toast.error(result?.message ?? "No pudimos enviar tu tarea. Intenta de nuevo.");
    return result;
  }, null);

  const supported = useSyncExternalStore(noop, () => "MediaRecorder" in window && Boolean(navigator.mediaDevices), () => false);
  const written = type === "text";
  const canRecord = (type === "voice" || type === "audio") && supported;
  const pick = PICK[type] ?? ANY;
  const changed = text.trim() !== defaultText.trim();
  const dirty = recording || busy || Boolean(file) || changed;
  // Una nota de voz, un video o una partitura necesitan su archivo; un ejercicio también se puede responder escrito.
  const enough = Boolean(file) || (hasFile && !drop) || ((written || type === "exercise") && Boolean(text.trim()));
  const ready = enough && (Boolean(file) || changed || drop);

  // Si sale mientras graba, se apaga el micrófono y esa grabación no se sube.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);
  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty, onDirty]);
  const play = file?.play;
  useEffect(() => () => { if (play) URL.revokeObjectURL(play); }, [play]);

  async function upload(blob: Blob, name: string, mime: string) {
    setError("");
    if (blob.size > MAX) return setError("El archivo pasa de 100 MB.");
    setBusy(true);
    const key = `${userId}/${assignmentId}/${safeName(name)}`;
    const real = mime.split(";")[0];
    // El almacenamiento acepta grabaciones WebM como video/webm; la entrega guarda el tipo real (audio/webm).
    const contentType = real === "audio/webm" ? "video/webm" : (STORED_AS[real] ?? real) || "application/octet-stream";
    const { error: upErr } = await browserClient()
      .storage.from(BUCKET)
      // El tipo va en el archivo mismo: con un Blob, la opción contentType de Supabase no se envía.
      .upload(key, new Blob([blob], { type: contentType }), { contentType, upsert: false })
      .catch(() => ({ error: true }));
    setBusy(false);
    if (upErr) return setError("No pudimos subir el archivo. Revisa tu conexión, que sea audio, video, foto, PDF o Word y que pese menos de 100 MB.");
    setFile({ key, name, mime: real, size: blob.size, play: real.startsWith("audio/") ? URL.createObjectURL(blob) : null });
  }

  async function toggleRecording() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current) return stream.getTracks().forEach((t) => t.stop());
      // Primero AAC, que suena en todos los celulares y computadores.
      const mime = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (gone.current) return;
        onRecording(false);
        const real = rec.mimeType || mime || "audio/webm";
        const blob = new Blob(chunks, { type: real });
        if (!blob.size) return setError("La grabación quedó vacía. Intenta de nuevo.");
        void upload(blob, real.startsWith("audio/mp4") ? "nota-de-voz.m4a" : "nota-de-voz.webm", real);
      };
      recorder.current = rec;
      rec.start();
      setSecs(0);
      onRecording(true);
    } catch {
      setError("No pudimos usar el micrófono. Revisa el permiso del navegador o sube un archivo.");
    }
  }

  const PickIcon = pick.icon;
  const main = !written && !canRecord;
  return (
    <form action={run} className="grid gap-5">
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="fileKey" value={file?.key ?? ""} />
      <input type="hidden" name="mimeType" value={file?.mime ?? ""} />
      <input type="hidden" name="size" value={file?.size ?? ""} />

      {written && <Answer label="Tu respuesta" rows={8} value={text} onChange={setText} />}

      {file ? (
        <div className="grid gap-3 border-b border-line pb-3">
          <div className="flex items-center gap-3">
            <FileText size={18} aria-hidden="true" className="shrink-0" />
            <span className="min-w-0 flex-1 truncate font-semibold">{file.name}</span>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                void browserClient().storage.from(BUCKET).remove([file.key]);
                setFile(null);
              }}
              className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline-offset-4 hover:text-paper hover:underline"
            >
              <Trash2 size={15} aria-hidden="true" /> Quitar
            </button>
          </div>
          {file.play && <audio src={file.play} controls aria-label="Escucha tu audio antes de entregarlo" className="mb-1 w-full" />}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          {recording && recordingArt}
          <div className="flex flex-col items-start gap-3 empty:hidden xl:flex-row-reverse xl:items-center xl:gap-4">
            {recording && (
              <>
                <span role="status" className="sr-only">Grabando</span>
                <span aria-hidden="true" className="display text-2xl tabular-nums">{clock(secs)}</span>
              </>
            )}
            {canRecord && !busy && (
              <button type="button" onClick={toggleRecording} className="btn btn-primary">
                {recording ? <Square size={16} fill="currentColor" aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
                {recording ? "Detener" : "Grabar"}
              </button>
            )}
          </div>
          {!recording && (
            <label className={`btn cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-brand ${main && !busy ? "btn-primary" : "btn-ghost"}`}>
              {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <PickIcon size={18} aria-hidden="true" />}
              <span role="status">{busy ? "Subiendo…" : pick.label}</span>
              <input
                type="file"
                className="sr-only"
                accept={pick.accept}
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void upload(f, f.name, f.type);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
      {hasFile && !file && (
        <label className="flex min-h-11 items-center gap-3 text-sm text-muted">
          <input type="checkbox" name="removeFile" value="1" checked={drop} onChange={(e) => setDrop(e.target.checked)} className="size-5 accent-brand" /> Quitar el archivo que ya entregué
        </label>
      )}

      {!written && <Answer label={type === "exercise" ? "Tu respuesta (opcional si subes un archivo)" : "Mensaje para tu maestro (opcional)"} rows={2} value={text} onChange={setText} />}

      <button className={`btn justify-self-start ${ready ? "btn-primary" : "btn-ghost"}`} disabled={!ready || pending || busy || recording} aria-busy={pending}>
        {pending ? "Enviando…" : submitLabel}
      </button>
    </form>
  );
}

function Answer({ label, rows, value, onChange }: { label: string; rows: number; value: string; onChange: (v: string) => void }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold">
      {label}
      <textarea
        name="content"
        rows={rows}
        maxLength={20000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-base font-normal focus:border-paper focus:outline-none"
      />
    </label>
  );
}

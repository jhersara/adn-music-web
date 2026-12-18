"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, Mic, Paperclip, Square, Trash2 } from "lucide-react";
import { useResultToast } from "@/components/toast";
import { submitAssignment } from "@/lib/student-actions";
import { browserClient } from "@/lib/supabase/browser";

const MAX = 100 * 1024 * 1024;
const ACCEPT =
  "application/pdf,audio/mpeg,audio/wav,audio/ogg,audio/mp4,video/mp4,video/webm,image/jpeg,image/png,image/webp,.doc,.docx,.odt";

/** Nombre seguro para el almacenamiento: solo letras, números, punto, guion y guion bajo. */
function safeName(name: string) {
  const clean = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${Date.now()}-${clean.slice(-80) || "archivo"}`;
}

const noop = () => () => {};

type Upload = { key: string; name: string; mime: string; size: number };

/**
 * Entrega de una tarea: texto, archivo y, si la tarea es de voz o audio, grabación desde el navegador.
 * El archivo sube directo al almacenamiento privado (carpeta del estudiante) y luego se registra la entrega.
 */
export function SubmissionForm({
  assignmentId,
  userId,
  type,
  defaultText,
  resubmit,
  hasFile = false,
}: {
  assignmentId: string;
  userId: string;
  type: string;
  defaultText?: string;
  resubmit: boolean;
  hasFile?: boolean;
}) {
  const [file, setFile] = useState<Upload | null>(null);
  const [state, run, pending] = useActionState(async (prev: Parameters<typeof submitAssignment>[0], fd: FormData) => {
    const result = await submitAssignment(prev, fd);
    if (result?.ok) setFile(null);
    return result;
  }, null);
  useResultToast(state?.at, state?.ok, state?.message);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const supported = useSyncExternalStore(noop, () => "MediaRecorder" in window && Boolean(navigator.mediaDevices), () => false);
  const canRecord = (type === "voice" || type === "audio") && supported;

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), []);

  async function upload(blob: Blob, name: string, mime: string) {
    setError("");
    if (blob.size > MAX) return setError("El archivo pasa de 100 MB.");
    setBusy(true);
    const key = `${userId}/${assignmentId}/${safeName(name)}`;
    // El almacenamiento acepta grabaciones WebM como video/webm; la entrega guarda el tipo real (audio/webm).
    const contentType = mime.startsWith("audio/webm") ? "video/webm" : mime || "application/octet-stream";
    const { error: upErr } = await browserClient().storage.from("assignment-submissions").upload(key, blob, { contentType, upsert: false });
    setBusy(false);
    if (upErr) return setError("No pudimos subir el archivo. Revisa el tipo (PDF, audio, video, imagen o Word) y que pese menos de 100 MB.");
    setFile({ key, name, mime: mime.split(";")[0], size: blob.size });
  }

  async function toggleRecording() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const real = rec.mimeType || mime || "audio/webm";
        const blob = new Blob(chunks.current, { type: real });
        void upload(blob, real.startsWith("audio/mp4") ? "nota-de-voz.m4a" : "nota-de-voz.webm", real);
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError("No pudimos usar el micrófono. Revisa el permiso del navegador o sube un archivo.");
    }
  }

  return (
    <form action={run} className="grid gap-4">
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="fileKey" value={file?.key ?? ""} />
      <input type="hidden" name="mimeType" value={file?.mime ?? ""} />
      <input type="hidden" name="size" value={file?.size ?? ""} />

      <div className="grid gap-1.5">
        <label htmlFor="sub-text" className="text-sm font-semibold">
          Tu respuesta {type === "text" ? "" : <span className="font-normal text-muted">(opcional si adjuntas archivo)</span>}
        </label>
        <textarea
          id="sub-text"
          name="content"
          rows={type === "text" ? 8 : 3}
          maxLength={20000}
          defaultValue={defaultText}
          className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-sm focus:border-paper focus:outline-none"
        />
      </div>

      {file ? (
        <div className="flex items-center gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 text-sm">
          <Paperclip size={16} aria-hidden="true" className="shrink-0 text-brand" />
          <span className="min-w-0 flex-1 truncate">{file.name}</span>
          <button
            type="button"
            onClick={() => {
              void browserClient().storage.from("assignment-submissions").remove([file.key]);
              setFile(null);
            }}
            className="inline-flex items-center gap-1 text-muted hover:text-paper"
          >
            <Trash2 size={14} aria-hidden="true" /> Quitar
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm hover:border-paper has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Paperclip size={16} aria-hidden="true" />}
            <span>{busy ? "Subiendo…" : "Adjuntar archivo (audio, video, PDF, imagen o Word · máx. 100 MB)"}</span>
            <input
              type="file"
              className="sr-only"
              accept={ACCEPT}
              disabled={busy || recording}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f, f.name, f.type);
                e.target.value = "";
              }}
            />
          </label>
          {canRecord && (
            <button type="button" onClick={toggleRecording} disabled={busy} className={`btn btn-sm ${recording ? "btn-primary" : "btn-ghost"}`} aria-pressed={recording}>
              {recording ? <Square size={14} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
              {recording ? "Detener y adjuntar" : "Grabar nota de voz"}
            </button>
          )}
        </div>
      )}
      {hasFile && !file && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" name="removeFile" value="1" className="size-4 accent-brand" /> Quitar el archivo que ya entregué
        </label>
      )}
      {recording && (
        <p role="status" className="flex items-center gap-2 text-sm text-brand">
          <span className="size-2 animate-pulse rounded-full bg-brand" aria-hidden="true" /> Grabando… pulsa «Detener» cuando termines.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={pending || busy || recording} aria-busy={pending}>
          {pending ? "Enviando…" : resubmit ? "Enviar de nuevo" : "Entregar tarea"}
        </button>
      </div>
    </form>
  );
}

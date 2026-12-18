"use client";

import { useState } from "react";
import { Loader2, Paperclip } from "lucide-react";
import { ActionForm } from "@/components/teacher/action-form";
import { submitClassLog } from "@/lib/teacher-actions";
import { browserClient } from "@/lib/supabase/browser";

const MAX = 100 * 1024 * 1024;

function kindOf(mime: string) {
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  return "document";
}

/** Sube la evidencia de una clase dada (foto, PDF, audio o video) y la envía a revisión para el pago. */
export function ClassLogForm({ sessionId, userId }: { sessionId: string; userId: string }) {
  const [path, setPath] = useState("");
  const [kind, setKind] = useState("document");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <ActionForm action={submitClassLog} submit="Enviar evidencia" pendingLabel="Enviando…">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="evidencePath" value={path} />
      <input type="hidden" name="evidenceType" value={kind} />
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm hover:border-paper">
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Paperclip size={16} aria-hidden="true" />}
        <span className="truncate">{busy ? "Subiendo…" : name || "Elegir archivo (foto, PDF, audio, video o documento)"}</span>
        <input
          type="file"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp,application/pdf,audio/mpeg,audio/wav,audio/ogg,video/mp4,video/webm,.doc,.docx,.odt"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            setError("");
            if (!file) return;
            if (file.size > MAX) return setError("El archivo pasa de 100 MB.");
            setBusy(true);
            const objectPath = `${userId}/${crypto.randomUUID()}`;
            const { error: upErr } = await browserClient().storage.from("teacher-evidence").upload(objectPath, file, { contentType: file.type || undefined });
            setBusy(false);
            if (upErr) return setError("No pudimos subir el archivo. Revisa el tipo y el tamaño.");
            setPath(objectPath);
            setKind(kindOf(file.type));
            setName(file.name);
          }}
        />
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <textarea name="notes" rows={2} maxLength={2000} placeholder="Notas sobre la clase (opcional)" aria-label="Notas sobre la clase" className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-sm focus:border-paper focus:outline-none" />
    </ActionForm>
  );
}

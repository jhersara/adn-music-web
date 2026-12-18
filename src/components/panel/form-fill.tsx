"use client";

/* eslint-disable @next/next/no-img-element -- imágenes de preguntas: URLs que pega el administrador, de cualquier dominio. */
import { useActionState, useId, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Paperclip, Loader2 } from "lucide-react";
import { useResultToast } from "@/components/toast";
import { submitMyForm } from "@/lib/panel-actions";
import { browserClient } from "@/lib/supabase/browser";

export type FillQuestion = {
  id: string;
  type: string;
  label: string;
  required: boolean;
  options: unknown;
  image_url: string | null;
};
type Answer = string | string[];

const input = "w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm focus:border-paper focus:outline-none";
const MAX_FILE = 100 * 1024 * 1024;

const optionsOf = (q: FillQuestion) => (Array.isArray(q.options) ? q.options.filter((o): o is string => typeof o === "string") : []);

/** Sube el archivo a la carpeta privada del estudiante y devuelve la referencia que espera la base. */
async function uploadFile(userId: string, formId: string, file: File) {
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
  const path = `${userId}/${formId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await browserClient().storage.from("form-submissions").upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw new Error("No pudimos subir el archivo. Revisa que no pase de 100 MB y que sea de un tipo permitido.");
  return `storage://form-submissions/${path}`;
}

function Question({
  q,
  value,
  onChange,
  userId,
  formId,
}: {
  q: FillQuestion;
  value: Answer | undefined;
  onChange: (v: Answer) => void;
  userId: string;
  formId: string;
}) {
  const id = useId();
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const opts = optionsOf(q);
  const text = typeof value === "string" ? value : "";
  const label = (
    <span className="font-bold">
      {q.label}
      {q.required && <span className="text-brand" aria-hidden="true"> *</span>}
      {q.required && <span className="sr-only"> (obligatoria)</span>}
    </span>
  );

  if (q.type === "info") {
    return (
      <div className="rounded-2xl border border-line bg-ink-soft p-5 text-sm whitespace-pre-line">
        {q.image_url && <img src={q.image_url} alt="" className="mb-4 max-h-72 rounded-xl object-contain" />}
        {q.label}
      </div>
    );
  }

  const image = q.image_url ? <img src={q.image_url} alt="" className="max-h-72 rounded-xl object-contain" /> : null;

  if (["single_choice", "multiple_choice", "yes_no"].includes(q.type)) {
    const choices = q.type === "yes_no" ? [{ v: "yes", l: "Sí" }, { v: "no", l: "No" }] : opts.map((o) => ({ v: o, l: o }));
    const multi = q.type === "multiple_choice";
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className="grid gap-3">
        <legend className="mb-1">{label}</legend>
        {image}
        {choices.map((c) => (
          <label key={c.v} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm has-[:checked]:border-brand">
            <input
              type={multi ? "checkbox" : "radio"}
              name={q.id}
              value={c.v}
              checked={multi ? selected.includes(c.v) : text === c.v}
              onChange={(e) => onChange(multi ? (e.target.checked ? [...selected, c.v] : selected.filter((s) => s !== c.v)) : c.v)}
              className="size-4 accent-[var(--color-brand)]"
            />
            {c.l}
          </label>
        ))}
      </fieldset>
    );
  }

  if (q.type === "file" || q.type === "image") {
    return (
      <div className="grid gap-2">
        <label htmlFor={id}>{label}</label>
        {image}
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-4 text-sm hover:border-paper">
          {uploading ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Paperclip size={18} aria-hidden="true" />}
          <span className="truncate">{uploading ? "Subiendo…" : fileName || (q.type === "image" ? "Elegir imagen" : "Elegir archivo")}</span>
          <input
            id={id}
            type="file"
            className="sr-only"
            accept={q.type === "image" ? "image/*" : undefined}
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              setFileError("");
              if (!file) return;
              if (file.size > MAX_FILE) return setFileError("El archivo pasa de 100 MB.");
              setUploading(true);
              try {
                onChange(await uploadFile(userId, formId, file));
                setFileName(file.name);
              } catch (err) {
                setFileError(err instanceof Error ? err.message : "No pudimos subir el archivo.");
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>
        {fileError && <p role="alert" className="text-sm text-danger">{fileError}</p>}
      </div>
    );
  }

  if (q.type === "dropdown") {
    return (
      <div className="grid gap-2">
        <label htmlFor={id}>{label}</label>
        {image}
        <select id={id} value={text} onChange={(e) => onChange(e.target.value)} className={`${input} h-11`}>
          <option value="">Elige una opción</option>
          {opts.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
    );
  }

  const kind: Record<string, string> = { number: "text", date: "date", time: "time", email: "email" };
  return (
    <div className="grid gap-2">
      <label htmlFor={id}>{label}</label>
      {image}
      {q.type === "long_text" ? (
        <textarea id={id} rows={5} maxLength={10000} value={text} onChange={(e) => onChange(e.target.value)} className={`${input} py-3`} />
      ) : (
        <input
          id={id}
          type={kind[q.type] ?? "text"}
          inputMode={q.type === "number" ? "decimal" : undefined}
          maxLength={2000}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className={`${input} h-11`}
        />
      )}
    </div>
  );
}

export function FormFill({ formId, userId, questions }: { formId: string; userId: string; questions: FillQuestion[] }) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [state, action, pending] = useActionState(submitMyForm, null);
  // El envío correcto ya muestra su pantalla de confirmación; el aviso emergente es para los errores.
  useResultToast(state?.ok ? undefined : state?.at, false, state?.message);

  if (state?.ok) {
    return (
      <div role="status" className="rounded-2xl border border-success/40 bg-success/10 p-8 text-center">
        <CheckCircle2 size={40} aria-hidden="true" className="mx-auto text-success" />
        <p className="mt-4 text-lg font-bold">{state.message}</p>
        <Link href="/panel/formularios" className="btn btn-ghost mt-6">Volver a formularios</Link>
      </div>
    );
  }

  const payload = Object.fromEntries(Object.entries(answers).filter(([, v]) => (Array.isArray(v) ? v.length : v !== "")));

  return (
    <form action={action} className="grid gap-8">
      <input type="hidden" name="formId" value={formId} />
      <input type="hidden" name="answers" value={JSON.stringify(payload)} />
      {questions.map((q) => (
        <Question key={q.id} q={q} formId={formId} userId={userId} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
      ))}
      <p className="text-xs text-muted">Las preguntas con <span className="text-brand">*</span> son obligatorias.</p>
      <div className="grid gap-3">
        <button className="btn btn-primary justify-self-start" disabled={pending} aria-busy={pending}>{pending ? "Enviando…" : "Enviar respuestas"}</button>
      </div>
    </form>
  );
}

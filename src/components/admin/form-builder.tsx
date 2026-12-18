"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Trash2, X } from "lucide-react";
import { ActionForm, Submit } from "@/components/admin/form";
import { saveForm } from "@/lib/admin/form-actions";
import { QUESTION_TYPES } from "@/lib/admin/shared";

export type BuilderQuestion = {
  key: string;
  id?: string;
  type: string;
  label: string;
  required: boolean;
  options: string[];
  imageUrl?: string;
};
export type BuilderForm = {
  id?: string;
  title: string;
  description: string;
  status: "draft" | "published";
  course_id: string;
  allow_multiple: boolean;
  questions: BuilderQuestion[];
};

const CHOICE = new Set(["single_choice", "multiple_choice", "dropdown"]);
const control =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm placeholder:text-muted-2 hover:border-muted-2 focus:border-paper focus:outline-none";
const newKey = () => Math.random().toString(36).slice(2, 10);
const blank = (): BuilderQuestion => ({ key: newKey(), type: "short_text", label: "", required: false, options: [] });

/**
 * Editor de formularios: preguntas con su tipo, opciones y orden.
 * Si el formulario ya tiene respuestas, las preguntas quitadas se conservan en la base para no perder datos.
 */
export function FormBuilder({
  initial,
  courses,
  responses = 0,
}: {
  initial?: BuilderForm;
  courses: { id: string; title: string }[];
  responses?: number;
}) {
  const [form, setForm] = useState<BuilderForm>(() => initial ?? emptyForm());
  const set = <K extends keyof BuilderForm>(k: K, v: BuilderForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setQ = (key: string, patch: Partial<BuilderQuestion>) =>
    setForm((f) => ({ ...f, questions: f.questions.map((q) => (q.key === key ? { ...q, ...patch } : q)) }));
  const move = (i: number, dir: -1 | 1) =>
    setForm((f) => {
      const qs = [...f.questions];
      const j = i + dir;
      if (j < 0 || j >= qs.length) return f;
      [qs[i], qs[j]] = [qs[j], qs[i]];
      return { ...f, questions: qs };
    });

  const payload = JSON.stringify({
    id: form.id ?? "",
    title: form.title,
    description: form.description,
    status: form.status,
    course_id: form.course_id,
    allow_multiple: form.allow_multiple,
    questions: form.questions.map(({ key: _k, ...q }) => {
      void _k;
      return { ...q, id: q.id ?? "", options: q.options.map((o) => o.trim()).filter(Boolean) };
    }),
  });

  return (
    <ActionForm action={saveForm} className="grid gap-6">
      {() => (
        <>
          <input type="hidden" name="payload" value={payload} />

          <section className="grid gap-4 rounded-2xl border border-line bg-ink-soft p-5">
            <div className="grid gap-1.5">
              <label htmlFor="f-title" className="text-sm font-semibold">Título</label>
              <input id="f-title" value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={180} className={`${control} h-11`} placeholder="Ej. Encuesta de inicio de curso" />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="f-desc" className="text-sm font-semibold">Descripción (opcional)</label>
              <textarea id="f-desc" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={4000} className={`${control} py-2.5`} />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="grid gap-1.5">
                <label htmlFor="f-course" className="text-sm font-semibold">¿Quién lo responde?</label>
                <select id="f-course" value={form.course_id} onChange={(e) => set("course_id", e.target.value)} className={`${control} h-11`}>
                  <option value="">Todos los estudiantes</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>Inscritos en: {c.title}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="f-status" className="text-sm font-semibold">Estado</label>
                <select id="f-status" value={form.status} onChange={(e) => set("status", e.target.value as BuilderForm["status"])} className={`${control} h-11`}>
                  <option value="draft">Borrador (oculto)</option>
                  <option value="published">Publicado</option>
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-line p-3 text-sm">
                <input type="checkbox" checked={form.allow_multiple} onChange={(e) => set("allow_multiple", e.target.checked)} className="size-4 accent-[var(--color-brand)]" />
                Permitir varias respuestas por persona
              </label>
            </div>
          </section>

          {responses > 0 && (
            <p className="rounded-xl border border-brand/40 bg-brand-soft p-3.5 text-sm">
              Este formulario ya tiene {responses} {responses === 1 ? "respuesta" : "respuestas"}. Puedes editar textos y agregar preguntas; las preguntas que quites se conservan para no perder lo que ya respondieron.
            </p>
          )}

          <ol className="grid gap-3">
            {form.questions.map((q, i) => (
              <li key={q.key} className="rounded-2xl border border-line bg-ink-soft p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="text-xs font-bold tracking-[0.08em] text-muted uppercase">Pregunta {i + 1}</p>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir pregunta" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface hover:text-paper disabled:opacity-30">
                      <ArrowUp size={16} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === form.questions.length - 1} aria-label="Bajar pregunta" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface hover:text-paper disabled:opacity-30">
                      <ArrowDown size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, questions: f.questions.filter((x) => x.key !== q.key) }))}
                      disabled={form.questions.length === 1}
                      aria-label="Quitar pregunta"
                      className="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-30"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-[1fr_220px]">
                  <div className="grid gap-1.5">
                    <label htmlFor={`q-${q.key}`} className="text-sm font-semibold">{q.type === "info" ? "Texto" : "Pregunta"}</label>
                    <input id={`q-${q.key}`} value={q.label} onChange={(e) => setQ(q.key, { label: e.target.value })} maxLength={300} className={`${control} h-11`} />
                  </div>
                  <div className="grid gap-1.5">
                    <label htmlFor={`t-${q.key}`} className="text-sm font-semibold">Tipo</label>
                    <select
                      id={`t-${q.key}`}
                      value={q.type}
                      onChange={(e) => {
                        const type = e.target.value;
                        setQ(q.key, { type, options: CHOICE.has(type) ? (q.options.length ? q.options : ["", ""]) : [], required: type === "info" ? false : q.required });
                      }}
                      className={`${control} h-11`}
                    >
                      {QUESTION_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {CHOICE.has(q.type) && (
                  <fieldset className="mt-4 grid gap-2">
                    <legend className="mb-1.5 text-sm font-semibold">Opciones</legend>
                    {q.options.map((o, oi) => (
                      <div key={oi} className="flex gap-2">
                        <input
                          value={o}
                          aria-label={`Opción ${oi + 1}`}
                          onChange={(e) => setQ(q.key, { options: q.options.map((x, xi) => (xi === oi ? e.target.value : x)) })}
                          maxLength={160}
                          className={`${control} h-10`}
                          placeholder={`Opción ${oi + 1}`}
                        />
                        <button type="button" onClick={() => setQ(q.key, { options: q.options.filter((_, xi) => xi !== oi) })} aria-label={`Quitar opción ${oi + 1}`} className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:text-danger">
                          <X size={16} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                    {q.options.length < 20 && (
                      <button type="button" onClick={() => setQ(q.key, { options: [...q.options, ""] })} className="justify-self-start text-sm font-semibold text-muted hover:text-paper">
                        + Agregar opción
                      </button>
                    )}
                  </fieldset>
                )}

                {q.type === "image_question" && (
                  <div className="mt-4 grid gap-1.5">
                    <label htmlFor={`i-${q.key}`} className="text-sm font-semibold">Enlace de la imagen</label>
                    <input id={`i-${q.key}`} value={q.imageUrl ?? ""} onChange={(e) => setQ(q.key, { imageUrl: e.target.value })} placeholder="https://…" className={`${control} h-10`} />
                  </div>
                )}

                {q.type !== "info" && (
                  <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-muted">
                    <input type="checkbox" checked={q.required} onChange={(e) => setQ(q.key, { required: e.target.checked })} className="size-4 accent-[var(--color-brand)]" />
                    Obligatoria
                  </label>
                )}
              </li>
            ))}
          </ol>

          {form.questions.length < 100 && (
            <button type="button" onClick={() => setForm((f) => ({ ...f, questions: [...f.questions, blank()] }))} className="btn btn-sm btn-ghost justify-self-start">
              <Plus size={16} aria-hidden="true" /> Agregar pregunta
            </button>
          )}

          <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-line bg-ink/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
            <Submit>
              <Save size={16} aria-hidden="true" /> {form.id ? "Guardar cambios" : "Crear formulario"}
            </Submit>
            <span className="text-sm text-muted">{form.questions.length} {form.questions.length === 1 ? "pregunta" : "preguntas"}</span>
          </div>
        </>
      )}
    </ActionForm>
  );
}

const emptyForm = (): BuilderForm => ({
  title: "",
  description: "",
  status: "draft",
  course_id: "",
  allow_multiple: false,
  questions: [blank()],
});

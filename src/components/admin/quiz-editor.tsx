"use client";

import { useState } from "react";
import { CircleCheck, ClipboardCheck, Pencil, Plus, X } from "lucide-react";
import {
  ActionForm,
  Submit,
  TextArea,
  TextInput,
  Toggle,
} from "@/components/admin/form";
import { Badge } from "@/components/admin/ui";
import { saveQuiz } from "@/lib/admin/course-actions";

export type QuizQuestion = {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
};
export type ModuleQuiz = {
  id: string;
  title: string;
  instructions: string | null;
  questions: QuizQuestion[];
  passing_score: number;
  max_attempts: number | null;
  status: string;
};

/** Claves estables para las listas que se editan (solo viven en el navegador). */
let seq = 0;
const next = () => ++seq;

type Draft = {
  key: number;
  prompt: string;
  options: { key: number; text: string }[];
  correct: number;
};

const field =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 text-[15px] placeholder:text-muted-2 transition-colors hover:border-muted-2 focus:border-paper focus:outline-none";

function QuizForm({
  moduleId,
  moduleTitle,
  quiz,
  onDone,
}: {
  moduleId: string;
  moduleTitle: string;
  quiz: ModuleQuiz | null;
  onDone: () => void;
}) {
  const blank = (): Draft => ({
    key: next(),
    prompt: "",
    options: [
      { key: next(), text: "" },
      { key: next(), text: "" },
    ],
    correct: 0,
  });
  const [items, setItems] = useState<Draft[]>(() =>
    quiz?.questions.length
      ? quiz.questions.map((q) => ({
          key: next(),
          prompt: q.prompt,
          options: q.options.map((o) => ({ key: next(), text: o.text })),
          correct: Math.max(
            0,
            q.options.findIndex((o) => o.id === q.correctOptionId),
          ),
        }))
      : [blank()],
  );

  const edit = (i: number, change: (d: Draft) => Draft) =>
    setItems((list) => list.map((d, j) => (j === i ? change(d) : d)));
  const payload = JSON.stringify(
    items.map((d) => ({
      prompt: d.prompt,
      options: d.options.map((o) => o.text),
      correct: d.correct,
    })),
  );

  return (
    <ActionForm
      action={saveQuiz}
      onDone={onDone}
      className="grid gap-5 rounded-xl border border-line-strong bg-surface p-4"
    >
      {(state) => (
        <>
          <input type="hidden" name="module_id" value={moduleId} />
          <input type="hidden" name="questions" value={payload} />
          <TextInput
            name="title"
            label="Título del cuestionario"
            state={state}
            defaultValue={quiz?.title ?? `Cuestionario · ${moduleTitle}`}
            autoFocus
          />
          <TextArea
            name="instructions"
            label="Instrucciones (opcional)"
            state={state}
            defaultValue={quiz?.instructions ?? ""}
            rows={2}
            placeholder="Lee cada pregunta con calma. Puedes volver a la lección si lo necesitas."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              name="passing_score"
              label="Nota para aprobar (%)"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              state={state}
              defaultValue={String(quiz?.passing_score ?? 70)}
            />
            <TextInput
              name="max_attempts"
              label="Intentos permitidos"
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              state={state}
              defaultValue={quiz?.max_attempts ? String(quiz.max_attempts) : ""}
              placeholder="Sin límite"
              hint="Déjalo vacío para que pueda intentarlo las veces que quiera."
            />
          </div>

          <fieldset className="grid gap-4">
            <legend className="mb-3 text-sm font-semibold">Preguntas</legend>
            <ol className="grid gap-4">
              {items.map((d, i) => (
                <li
                  key={d.key}
                  className="grid gap-3 rounded-xl border border-line bg-ink-soft p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor={`qp-${d.key}`}
                      className="text-xs font-bold tracking-[0.12em] text-muted uppercase"
                    >
                      Pregunta {i + 1}
                    </label>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setItems((list) => list.filter((_, j) => j !== i))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-danger"
                      >
                        <X size={14} aria-hidden="true" /> Quitar pregunta
                      </button>
                    )}
                  </div>
                  <textarea
                    id={`qp-${d.key}`}
                    rows={2}
                    value={d.prompt}
                    onChange={(e) =>
                      edit(i, (x) => ({ ...x, prompt: e.target.value }))
                    }
                    placeholder="¿Qué nota suena en el primer espacio del pentagrama en clave de sol?"
                    className={`${field} py-2.5 leading-relaxed`}
                  />
                  <div
                    role="radiogroup"
                    aria-label={`Respuesta correcta de la pregunta ${i + 1}`}
                    className="grid gap-2"
                  >
                    <p className="text-xs text-muted">
                      Escribe las opciones y marca con el círculo la correcta.
                    </p>
                    {d.options.map((o, j) => (
                      <div key={o.key} className="flex items-center gap-2">
                        <label
                          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-surface-2"
                          title="Marcar como correcta"
                        >
                          <input
                            type="radio"
                            name={`correct-${d.key}`}
                            checked={d.correct === j}
                            onChange={() =>
                              edit(i, (x) => ({ ...x, correct: j }))
                            }
                            className="size-4 accent-[var(--color-brand)]"
                          />
                          <span className="sr-only">
                            Opción {j + 1} es la correcta
                          </span>
                        </label>
                        <input
                          value={o.text}
                          onChange={(e) =>
                            edit(i, (x) => ({
                              ...x,
                              options: x.options.map((y, k) =>
                                k === j ? { ...y, text: e.target.value } : y,
                              ),
                            }))
                          }
                          aria-label={`Opción ${j + 1} de la pregunta ${i + 1}`}
                          placeholder={`Opción ${j + 1}`}
                          className={`${field} h-11 ${d.correct === j ? "border-success/60" : ""}`}
                        />
                        {d.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              edit(i, (x) => ({
                                ...x,
                                options: x.options.filter((_, k) => k !== j),
                                correct:
                                  x.correct === j
                                    ? 0
                                    : x.correct > j
                                      ? x.correct - 1
                                      : x.correct,
                              }))
                            }
                            className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
                          >
                            <X size={15} aria-hidden="true" />
                            <span className="sr-only">
                              Quitar opción {j + 1}
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                    {d.options.length < 6 && (
                      <button
                        type="button"
                        onClick={() =>
                          edit(i, (x) => ({
                            ...x,
                            options: [...x.options, { key: next(), text: "" }],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 justify-self-start py-1 text-sm font-semibold text-muted hover:text-paper"
                      >
                        <Plus size={15} aria-hidden="true" /> Añadir opción
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {state.fields?.questions?.[0] && (
              <p role="alert" className="text-sm font-semibold text-danger">
                {state.fields.questions[0]}
              </p>
            )}
            {items.length < 50 && (
              <button
                type="button"
                onClick={() => setItems((list) => [...list, blank()])}
                className="btn btn-ghost btn-sm justify-self-start"
              >
                <Plus size={16} aria-hidden="true" /> Añadir pregunta
              </button>
            )}
          </fieldset>

          <Toggle
            name="publish"
            label="Publicado"
            description="Los estudiantes inscritos lo ven al final del módulo y lo pueden presentar."
            defaultChecked={quiz ? quiz.status === "published" : true}
          />
          <div className="flex gap-2">
            <Submit>Guardar cuestionario</Submit>
            <button
              type="button"
              onClick={onDone}
              className="btn btn-ghost btn-sm"
            >
              Cancelar
            </button>
          </div>
        </>
      )}
    </ActionForm>
  );
}

/** Cuestionario al final de un módulo: resumen y botón para crearlo o editarlo. */
export function ModuleQuizBlock({
  moduleId,
  moduleTitle,
  quiz,
}: {
  moduleId: string;
  moduleTitle: string;
  quiz: ModuleQuiz | null;
}) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <QuizForm
        moduleId={moduleId}
        moduleTitle={moduleTitle}
        quiz={quiz}
        onDone={() => setEditing(false)}
      />
    );
  if (!quiz)
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-paper"
      >
        <ClipboardCheck size={16} aria-hidden="true" /> Añadir cuestionario
      </button>
    );
  const n = quiz.questions.length;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
      <ClipboardCheck
        size={16}
        aria-hidden="true"
        className="shrink-0 text-brand"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{quiz.title}</p>
        <p className="text-xs text-muted">
          {n} {n === 1 ? "pregunta" : "preguntas"} · aprueba con{" "}
          {quiz.passing_score} %
          {quiz.max_attempts
            ? ` · ${quiz.max_attempts} ${quiz.max_attempts === 1 ? "intento" : "intentos"}`
            : ""}
        </p>
      </div>
      {quiz.status === "published" ? (
        <Badge tone="success">
          <CircleCheck size={12} className="mr-1" aria-hidden="true" />{" "}
          Publicado
        </Badge>
      ) : (
        <Badge>Borrador</Badge>
      )}
      <button
        type="button"
        onClick={() => setEditing(true)}
        title="Editar cuestionario"
        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-paper"
      >
        <Pencil size={15} aria-hidden="true" />
        <span className="sr-only">Editar el cuestionario {quiz.title}</span>
      </button>
    </div>
  );
}

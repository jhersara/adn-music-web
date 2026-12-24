"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Eye, FileText, Headphones, Pencil, Plus, Radio, SquarePlay, Trash2, Dumbbell } from "lucide-react";
import { ActionForm, ConfirmSubmit, Select, Submit, TextArea, TextInput, Toggle, usePending } from "@/components/admin/form";
import { Badge, EmptyState } from "@/components/admin/ui";
import { deleteLesson, deleteModule, moveItem, saveLesson, saveModule } from "@/lib/admin/course-actions";
import { LESSON_TYPES, labelOf } from "@/lib/admin/shared";
import { ModuleQuizBlock, type ModuleQuiz } from "@/components/admin/quiz-editor";

export type Lesson = {
  id: string;
  title: string;
  description: string | null;
  content_type: string;
  content: string | null;
  duration_minutes: number;
  is_preview: boolean;
  is_published: boolean;
};
export type Module = { id: string; title: string; description: string | null; lessons: Lesson[]; quiz: ModuleQuiz | null };
export type { ModuleQuiz };

const TYPE_ICON = { video: SquarePlay, audio: Headphones, pdf: FileText, text: FileText, live: Radio, exercise: Dumbbell } as const;

function MoveButtons({ kind, id, first, last }: { kind: "module" | "lesson"; id: string; first: boolean; last: boolean }) {
  return (
    <div className="flex">
      {(["up", "down"] as const).map((dir) => (
        <ActionForm key={dir} action={moveItem}>
          {() => (
            <>
              <input type="hidden" name="kind" value={kind} />
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="dir" value={dir} />
              <IconSubmit disabled={dir === "up" ? first : last} label={dir === "up" ? "Subir" : "Bajar"}>
                {dir === "up" ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
              </IconSubmit>
            </>
          )}
        </ActionForm>
      ))}
    </div>
  );
}

function IconSubmit({ children, label, disabled }: { children: React.ReactNode; label: string; disabled?: boolean }) {
  const pending = usePending();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      title={label}
      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-paper disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
      <span className="sr-only">{label}</span>
    </button>
  );
}

function ModuleForm({ courseId, module, onDone }: { courseId: string; module?: Module; onDone: () => void }) {
  return (
    <ActionForm action={saveModule} onDone={onDone} className="grid gap-4 rounded-xl border border-line-strong bg-surface p-4">
      {(state) => (
        <>
          <input type="hidden" name="course_id" value={courseId} />
          {module && <input type="hidden" name="id" value={module.id} />}
          <TextInput name="title" label="Nombre del módulo" state={state} defaultValue={module?.title} placeholder="Módulo 1 · Respiración" autoFocus />
          <TextArea name="description" label="Descripción (opcional)" state={state} defaultValue={module?.description ?? ""} rows={2} />
          <div className="flex gap-2">
            <Submit>{module ? "Guardar módulo" : "Añadir módulo"}</Submit>
            <button type="button" onClick={onDone} className="btn btn-ghost btn-sm">
              Cancelar
            </button>
          </div>
        </>
      )}
    </ActionForm>
  );
}

function LessonForm({ moduleId, lesson, onDone }: { moduleId: string; lesson?: Lesson; onDone: () => void }) {
  const [type, setType] = useState(lesson?.content_type ?? "video");
  const contentLabel =
    type === "text" || type === "exercise"
      ? "Contenido"
      : type === "live"
        ? "Instrucciones o enlace de la clase"
        : `Enlace del ${type === "pdf" ? "PDF" : type}`;
  return (
    <ActionForm action={saveLesson} onDone={onDone} className="grid gap-4 rounded-xl border border-line-strong bg-surface p-4">
      {(state) => (
        <>
          <input type="hidden" name="module_id" value={moduleId} />
          {lesson && <input type="hidden" name="id" value={lesson.id} />}
          <div className="grid gap-4 sm:grid-cols-[1fr_180px_140px]">
            <TextInput name="title" label="Título de la lección" state={state} defaultValue={lesson?.title} autoFocus />
            <Select
              name="content_type"
              label="Tipo"
              state={state}
              options={LESSON_TYPES}
              value={type}
              onChange={(e) => setType(e.target.value)}
            />
            <TextInput name="duration_minutes" label="Minutos que dura" type="number" min={0} max={10000} state={state} defaultValue={String(lesson?.duration_minutes ?? 0)} />
          </div>
          <TextArea name="description" label="Descripción (opcional)" state={state} defaultValue={lesson?.description ?? ""} rows={2} />
          <TextArea
            name="content"
            label={contentLabel}
            state={state}
            defaultValue={lesson?.content ?? ""}
            rows={type === "text" || type === "exercise" ? 6 : 2}
            hint={
              type === "video"
                ? "Pega el enlace de YouTube, Vimeo o del archivo (https://…)."
                : type === "audio" || type === "pdf"
                  ? "Pega un enlace https:// al archivo."
                  : undefined
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Toggle name="is_published" label="Publicada" description="Los estudiantes inscritos la pueden ver." defaultChecked={lesson?.is_published ?? true} />
            <Toggle name="is_preview" label="Vista previa gratis" description="Cualquiera la puede ver sin comprar." defaultChecked={lesson?.is_preview ?? false} />
          </div>
          <div className="flex gap-2">
            <Submit>{lesson ? "Guardar lección" : "Añadir lección"}</Submit>
            <button type="button" onClick={onDone} className="btn btn-ghost btn-sm">
              Cancelar
            </button>
          </div>
        </>
      )}
    </ActionForm>
  );
}

function LessonRow({ lesson, moduleId, first, last }: { lesson: Lesson; moduleId: string; first: boolean; last: boolean }) {
  const [editing, setEditing] = useState(false);
  const Icon = TYPE_ICON[lesson.content_type as keyof typeof TYPE_ICON] ?? FileText;
  if (editing) return <li className="py-2"><LessonForm moduleId={moduleId} lesson={lesson} onDone={() => setEditing(false)} /></li>;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Icon size={16} aria-hidden="true" className="shrink-0 text-muted" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{lesson.title}</p>
        <p className="text-xs text-muted">
          {labelOf(LESSON_TYPES, lesson.content_type)}
          {lesson.duration_minutes > 0 && ` · ${lesson.duration_minutes} min`}
        </p>
      </div>
      <div className="hidden gap-1.5 sm:flex">
        {lesson.is_preview && (
          <Badge tone="brand">
            <Eye size={12} className="mr-1" aria-hidden="true" /> Gratis
          </Badge>
        )}
        {!lesson.is_published && <Badge>Borrador</Badge>}
      </div>
      <MoveButtons kind="lesson" id={lesson.id} first={first} last={last} />
      <button type="button" onClick={() => setEditing(true)} title="Editar" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-paper">
        <Pencil size={15} aria-hidden="true" />
        <span className="sr-only">Editar {lesson.title}</span>
      </button>
      <ActionForm action={deleteLesson}>
        {() => (
          <>
            <input type="hidden" name="id" value={lesson.id} />
            <ConfirmSubmit question={`¿Borrar la lección “${lesson.title}”? También se borra el progreso de los estudiantes en ella.`} className="grid size-8 place-items-center rounded-lg hover:bg-surface-2">
              <Trash2 size={15} aria-hidden="true" />
              <span className="sr-only">Borrar {lesson.title}</span>
            </ConfirmSubmit>
          </>
        )}
      </ActionForm>
    </li>
  );
}

function ModuleBlock({ module, courseId, index, total }: { module: Module; courseId: string; index: number; total: number }) {
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const minutes = module.lessons.reduce((s, l) => s + l.duration_minutes, 0);

  return (
    <li className="rounded-2xl border border-line bg-ink-soft">
      {editing ? (
        <div className="p-4">
          <ModuleForm courseId={courseId} module={module} onDone={() => setEditing(false)} />
        </div>
      ) : (
        <div className="flex items-start gap-3 border-b border-line p-4">
          <div className="min-w-0 flex-1">
            <p className="font-bold">{module.title}</p>
            <p className="mt-0.5 text-xs text-muted">
              {module.lessons.length} {module.lessons.length === 1 ? "lección" : "lecciones"}
              {minutes > 0 && ` · ${minutes} min`}
            </p>
            {module.description && <p className="mt-2 text-sm text-muted">{module.description}</p>}
          </div>
          <MoveButtons kind="module" id={module.id} first={index === 0} last={index === total - 1} />
          <button type="button" onClick={() => setEditing(true)} title="Editar módulo" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-paper">
            <Pencil size={15} aria-hidden="true" />
            <span className="sr-only">Editar módulo {module.title}</span>
          </button>
          <ActionForm action={deleteModule}>
            {() => (
              <>
                <input type="hidden" name="id" value={module.id} />
                <ConfirmSubmit question={`¿Borrar el módulo “${module.title}” y sus ${module.lessons.length} lecciones?`} className="grid size-8 place-items-center rounded-lg hover:bg-surface-2">
                  <Trash2 size={15} aria-hidden="true" />
                  <span className="sr-only">Borrar módulo {module.title}</span>
                </ConfirmSubmit>
              </>
            )}
          </ActionForm>
        </div>
      )}

      <div className="px-4 pb-4">
        {module.lessons.length > 0 && (
          <ul className="divide-y divide-line">
            {module.lessons.map((l, i) => (
              <LessonRow key={l.id} lesson={l} moduleId={module.id} first={i === 0} last={i === module.lessons.length - 1} />
            ))}
          </ul>
        )}
        {adding ? (
          <div className="pt-3">
            <LessonForm moduleId={module.id} onDone={() => setAdding(false)} />
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-brand-hover">
            <Plus size={16} aria-hidden="true" /> Añadir lección
          </button>
        )}
        <div className="mt-4 border-t border-line pt-4">
          <ModuleQuizBlock moduleId={module.id} moduleTitle={module.title} quiz={module.quiz} />
        </div>
      </div>
    </li>
  );
}

export function Curriculum({ courseId, modules }: { courseId: string; modules: Module[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="grid gap-4">
      {modules.length === 0 && !adding && (
        <EmptyState
          title="Este curso aún no tiene contenido."
          action={
            <button type="button" onClick={() => setAdding(true)} className="btn btn-primary btn-sm">
              <Plus size={16} aria-hidden="true" /> Añadir el primer módulo
            </button>
          }
        >
          Organiza el curso en módulos (por ejemplo, por semanas o temas) y dentro de cada uno añade sus lecciones: videos, audios,
          PDF, ejercicios o clases en vivo.
        </EmptyState>
      )}
      {modules.length > 0 && (
        <ol className="grid gap-4">
          {modules.map((m, i) => (
            <ModuleBlock key={m.id} module={m} courseId={courseId} index={i} total={modules.length} />
          ))}
        </ol>
      )}
      {adding ? (
        <ModuleForm courseId={courseId} onDone={() => setAdding(false)} />
      ) : (
        modules.length > 0 && (
          <button type="button" onClick={() => setAdding(true)} className="btn btn-ghost btn-sm justify-self-start">
            <Plus size={16} aria-hidden="true" /> Añadir módulo
          </button>
        )
      )}
    </div>
  );
}

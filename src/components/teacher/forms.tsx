"use client";

import { useId, type ReactNode } from "react";
import { ActionForm } from "@/components/teacher/action-form";
import { TextField, inputClass } from "@/components/teacher/fields";
import { SUBMISSION_LABELS } from "@/lib/teacher-labels";
import { reviewSubmission, saveAssignment, saveSession, setAssignmentStatus, setSessionStatus } from "@/lib/teacher-actions";


function SelectField({ label, name, defaultValue, children }: { label: string; name: string; defaultValue?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
      <select id={id} name={name} defaultValue={defaultValue} className={inputClass}>
        {children}
      </select>
    </div>
  );
}

function AreaField({ label, name, defaultValue, rows = 4, maxLength }: { label: string; name: string; defaultValue?: string | null; rows?: number; maxLength: number }) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        maxLength={maxLength}
        defaultValue={defaultValue ?? ""}
        className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-sm focus:border-paper focus:outline-none"
      />
    </div>
  );
}

export type AssignmentValues = {
  id: string;
  title: string;
  instructions: string | null;
  submission_type: string;
  due_local: string;
  max_score: number;
  module_id: string | null;
};
export type ModuleOption = { id: string; title: string };

/** Crear (sin `assignment`) o editar una tarea. */
export function AssignmentForm({ courseId, modules, assignment }: { courseId: string; modules: ModuleOption[]; assignment?: AssignmentValues }) {
  const publishId = useId();
  return (
    <ActionForm action={saveAssignment} submit={assignment ? "Guardar cambios" : "Crear tarea"}>
      <input type="hidden" name="courseId" value={courseId} />
      {assignment && <input type="hidden" name="id" value={assignment.id} />}
      <TextField label="Título" name="title" required defaultValue={assignment?.title} />
      {modules.length > 0 && (
        <SelectField label="Módulo (hay que aprobarla para pasar al siguiente)" name="moduleId" defaultValue={assignment?.module_id ?? ""}>
          <option value="">De todo el curso (solo cuenta para el certificado)</option>
          {modules.map((m, i) => (
            <option key={m.id} value={m.id}>{`${i + 1}. ${m.title}`}</option>
          ))}
        </SelectField>
      )}
      <AreaField label="Instrucciones" name="instructions" defaultValue={assignment?.instructions} maxLength={10000} />
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField label="Cómo la entregan" name="submissionType" defaultValue={assignment?.submission_type ?? "audio"}>
          {Object.entries(SUBMISSION_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </SelectField>
        <TextField label="Fecha límite (hora Colombia)" name="dueAt" type="datetime-local" defaultValue={assignment?.due_local} />
        <TextField label="Nota máxima" name="maxScore" type="number" step="0.1" min={1} defaultValue={assignment?.max_score ?? 5} />
      </div>
      {!assignment && (
        <label htmlFor={publishId} className="flex items-center gap-2 text-sm">
          <input id={publishId} type="checkbox" name="publish" defaultChecked className="size-4 accent-brand" />
          Publicarla ya para mis estudiantes
        </label>
      )}
    </ActionForm>
  );
}

const STATUS_ACTIONS: Record<string, { to: string; label: string; confirm?: string }[]> = {
  draft: [{ to: "published", label: "Publicar" }],
  published: [
    { to: "closed", label: "Cerrar entregas", confirm: "¿Cerrar esta tarea? Tus estudiantes ya no podrán entregarla." },
    { to: "draft", label: "Pasar a borrador" },
  ],
  closed: [{ to: "published", label: "Reabrir" }],
};

export function AssignmentStatusButtons({ id, status }: { id: string; status: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {(STATUS_ACTIONS[status] ?? []).map((a) => (
        <ActionForm key={a.to} action={setAssignmentStatus} submit={a.label} confirm={a.confirm} buttonClass="btn btn-ghost btn-sm">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={a.to} />
        </ActionForm>
      ))}
    </div>
  );
}

export function ReviewForm({ submissionId, maxScore, score, feedback }: { submissionId: string; maxScore: number; score: number | null; feedback: string | null }) {
  return (
    <ActionForm action={reviewSubmission} submit={score == null ? "Calificar" : "Actualizar nota"}>
      <input type="hidden" name="submissionId" value={submissionId} />
      <TextField label={`Nota (de 0 a ${maxScore})`} name="score" type="number" step="0.1" min={0} required defaultValue={score ?? undefined} hint={`Aprueba desde ${(maxScore * 0.6).toLocaleString("es-CO", { maximumFractionDigits: 2 })}`} className="max-w-48" />
      <AreaField label="Comentario para el estudiante" name="feedback" defaultValue={feedback} rows={3} maxLength={10000} />
    </ActionForm>
  );
}

export type SessionValues = {
  id: string;
  course_id: string;
  student_id: string | null;
  title: string;
  description: string | null;
  starts_local: string;
  duration: number;
  meeting_url: string | null;
  location: string | null;
};

/** Programar (sin `session`) o editar una clase. `students` son los estudiantes activos por curso. */
export function SessionForm({
  courses,
  students,
  session,
  defaultCourse,
}: {
  courses: { id: string; title: string }[];
  students: { id: string; name: string; courseId: string }[];
  session?: SessionValues;
  defaultCourse?: string;
}) {
  return (
    <ActionForm action={saveSession} submit={session ? "Guardar cambios" : "Programar clase"}>
      {session && <input type="hidden" name="id" value={session.id} />}
      <SelectField label="Curso" name="courseId" defaultValue={session?.course_id ?? defaultCourse}>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>{c.title}</option>
        ))}
      </SelectField>
      <SelectField label="¿Para quién?" name="studentId" defaultValue={session?.student_id ?? ""}>
        <option value="">Todo el grupo del curso</option>
        {courses.map((c) => {
          const list = students.filter((s) => s.courseId === c.id);
          return list.length ? (
            <optgroup key={c.id} label={c.title}>
              {list.map((s) => (
                <option key={`${c.id}-${s.id}`} value={s.id}>{s.name} (clase individual)</option>
              ))}
            </optgroup>
          ) : null;
        })}
      </SelectField>
      <TextField label="Título" name="title" required defaultValue={session?.title} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Fecha y hora (hora Colombia)" name="startsAt" type="datetime-local" required defaultValue={session?.starts_local} />
        <SelectField label="Duración" name="duration" defaultValue={String(session?.duration ?? 60)}>
          {[30, 45, 60, 90, 120].map((m) => (
            <option key={m} value={m}>{m} minutos</option>
          ))}
        </SelectField>
      </div>
      <TextField
        label="Enlace externo (opcional)"
        name="meetingUrl"
        type="url"
        defaultValue={session?.meeting_url ?? ""}
        hint="Déjalo vacío y la clase será en el aula virtual de ADN Music. Pon un enlace solo si vas a usar Meet o Zoom."
      />
      <TextField label="Lugar (si es presencial)" name="location" defaultValue={session?.location ?? ""} />
      <AreaField label="Notas para los estudiantes" name="description" defaultValue={session?.description} rows={3} maxLength={2000} />
    </ActionForm>
  );
}

export function SessionStatusButtons({ id, canComplete, canCancel }: { id: string; canComplete: boolean; canCancel: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {canComplete && (
        <ActionForm action={setSessionStatus} submit="Marcar como dada" buttonClass="btn btn-primary btn-sm">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="completed" />
        </ActionForm>
      )}
      {canCancel && (
        <ActionForm action={setSessionStatus} submit="Cancelar clase" confirm="¿Cancelar esta clase? Tus estudiantes verán que fue cancelada." buttonClass="btn btn-ghost btn-sm">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="cancelled" />
        </ActionForm>
      )}
    </div>
  );
}

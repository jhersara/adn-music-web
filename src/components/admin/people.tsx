"use client";

import { useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { ActionForm, Select, Submit, TextArea, TextInput, Toggle, usePending } from "@/components/admin/form";
import { enrollByEmail, moderateReview, setEnrollmentStatus, updateUser } from "@/lib/admin/people-actions";
import { ENROLLMENT_STATUS, ROLE_OPTIONS } from "@/lib/admin/shared";

/** Inscribir a alguien a mano. Si `courseId` viene fijo, no muestra el selector de curso. */
export function EnrollForm({ courseId, courses }: { courseId?: string; courses?: { id: string; title: string }[] }) {
  return (
    <ActionForm action={enrollByEmail} resetOnSuccess className="rounded-2xl border border-line bg-ink-soft p-5">
      {(state) => (
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          {courseId ? (
            <input type="hidden" name="course_id" value={courseId} />
          ) : (
            <Select
              name="course_id"
              label="Curso"
              state={state}
              defaultValue=""
              options={[{ value: "", label: "Elige un curso" }, ...(courses ?? []).map((c) => ({ value: c.id, label: c.title }))]}
            />
          )}
          <TextInput
            name="email"
            label="Correo del estudiante"
            type="email"
            autoComplete="off"
            state={state}
            placeholder="nombre@correo.com"
            hint="Debe tener cuenta en ADN Music."
            className={courseId ? "md:col-span-2" : ""}
          />
          <Submit pending="Inscribiendo…" className="md:mb-5">
            <UserPlus size={16} aria-hidden="true" /> Inscribir
          </Submit>
        </div>
      )}
    </ActionForm>
  );
}

function AutoSubmitSelect({ name, value, options, label }: { name: string; value: string; options: { value: string; label: string }[]; label: string }) {
  const pending = usePending();
  return (
    <select
      name={name}
      defaultValue={value}
      aria-label={label}
      disabled={pending}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className="h-9 rounded-lg border border-line-strong bg-surface px-2.5 text-sm hover:border-muted-2 focus:border-paper focus:outline-none disabled:opacity-60"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function EnrollmentStatus({ id, status, label }: { id: string; status: string; label: string }) {
  return (
    <ActionForm action={setEnrollmentStatus}>
      {() => (
        <>
          <input type="hidden" name="id" value={id} />
          <AutoSubmitSelect name="status" value={status} options={ENROLLMENT_STATUS} label={label} />
        </>
      )}
    </ActionForm>
  );
}

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  bio: string | null;
  specialty: string | null;
  canCreateCourses?: boolean;
};

export function UserEditor({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-paper">
        <Pencil size={14} aria-hidden="true" /> Editar
        <span className="sr-only">a {user.name}</span>
      </button>
    );
  }
  return (
    <ActionForm action={updateUser} onDone={() => setOpen(false)} className="grid gap-4 rounded-xl border border-line-strong bg-surface p-4 text-left">
      {(state) => (
        <>
          <input type="hidden" name="id" value={user.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput name="name" label="Nombre" state={state} defaultValue={user.name} />
            <Select
              name="role"
              label="Rol"
              state={state}
              defaultValue={user.role}
              options={ROLE_OPTIONS}
              disabled={isSelf}
              hint={isSelf ? "No puedes cambiar tu propio rol." : undefined}
            />
            {isSelf && <input type="hidden" name="role" value={user.role} />}
            <TextInput name="specialty" label="Especialidad (maestros)" state={state} defaultValue={user.specialty ?? ""} placeholder="Ej. Canto lírico" />
          </div>
          <TextArea name="bio" label="Biografía (se muestra en la página del maestro)" state={state} defaultValue={user.bio ?? ""} rows={3} />
          {isSelf ? (
            <input type="hidden" name="isActive" value="on" />
          ) : (
            <Toggle name="isActive" label="Cuenta activa" description="Si la desactivas, la persona no podrá entrar ni comprar." defaultChecked={user.isActive} />
          )}
          {user.role === "teacher" && (
            <Toggle
              name="canCreateCourses"
              label="Puede crear sus propios cursos"
              description="Si lo activas, este maestro verá «Crear curso» en su panel y podrá enviar cursos a revisión. Sin el permiso, solo la academia crea cursos."
              defaultChecked={Boolean(user.canCreateCourses)}
            />
          )}
          <div className="flex gap-2">
            <Submit>Guardar</Submit>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm">
              Cancelar
            </button>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function ReviewModeration({ id, stars, comment, status }: { id: string; stars: number; comment: string | null; status: string }) {
  return (
    <ActionForm action={moderateReview} className="grid gap-3">
      {(state) => (
        <>
          <input type="hidden" name="id" value={id} />
          <TextArea name="comment" label="Comentario" state={state} defaultValue={comment ?? ""} rows={3} hint="Puedes corregir errores de escritura antes de publicarla." />
          <div className="flex flex-wrap items-end gap-3">
            <Select
              name="stars"
              label="Estrellas"
              defaultValue={String(stars)}
              options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "estrella" : "estrellas"}` }))}
              className="w-40"
            />
            <div className="flex flex-wrap gap-2">
              {status !== "approved" && (
                <button type="submit" name="status" value="approved" className="btn btn-primary btn-sm">
                  Aprobar
                </button>
              )}
              {status !== "rejected" && (
                <button type="submit" name="status" value="rejected" className="btn btn-ghost btn-sm">
                  Rechazar
                </button>
              )}
              {status === "approved" && (
                <button type="submit" name="status" value="approved" className="btn btn-ghost btn-sm">
                  Guardar cambios
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </ActionForm>
  );
}

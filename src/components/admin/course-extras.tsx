"use client";

import Image from "next/image";
import { useState } from "react";
import { Eye, EyeOff, ImageUp, Music2, Trash2 } from "lucide-react";
import { ActionForm, ConfirmSubmit, Submit } from "@/components/admin/form";
import { deleteCourse, deleteDemoCourses, removeCourseCover, setCourseStatus, uploadCourseCover } from "@/lib/admin/course-actions";
import type { ActionState } from "@/lib/admin/shared";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

/** Portada del curso. Por defecto usa las acciones del admin; el maestro pasa las suyas. */
export function CoverUploader({
  id,
  imageUrl,
  upload = uploadCourseCover,
  remove = removeCourseCover,
  noun = "portada",
  hint = "JPG, PNG o WebP, máximo 4 MB. Recomendado: horizontal 1600 × 1200.",
}: {
  id: string;
  imageUrl: string | null;
  upload?: Action;
  remove?: Action;
  /** Cómo se llama la imagen en los textos ("portada", "foto"). */
  noun?: string;
  hint?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? imageUrl;

  return (
    <div className="grid gap-4">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface-2">
        {shown ? (
          // La vista previa local es un blob; la guardada pasa por next/image.
          preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={`Vista previa de la ${noun}`} className="size-full object-cover" />
          ) : (
            <Image src={shown} alt={`${noun[0].toUpperCase()}${noun.slice(1)} actual`} fill sizes="(min-width: 1024px) 360px, 100vw" className="object-cover" />
          )
        ) : (
          <div className="grid size-full place-items-center text-center text-sm text-muted">
            <span className="grid justify-items-center gap-2">
              <Music2 size={28} aria-hidden="true" className="text-muted-2" />
              Sin {noun}
            </span>
          </div>
        )}
      </div>

      <ActionForm action={upload} onDone={() => setPreview(null)} resetOnSuccess>
        {(state) => (
          <div className="grid gap-3">
            <input type="hidden" name="id" value={id} />
            <label htmlFor="cover" className="text-sm font-semibold">
              {imageUrl ? `Cambiar ${noun}` : `Subir ${noun}`}
            </label>
            <input
              id="cover"
              name="cover"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              aria-invalid={state.fields?.cover ? true : undefined}
              aria-describedby="cover-hint"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPreview(f ? URL.createObjectURL(f) : null);
              }}
              className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border file:border-line-strong file:bg-surface file:px-4 file:py-2 file:text-sm file:font-semibold file:text-paper hover:file:border-paper"
            />
            <p id="cover-hint" className="text-xs text-muted">
              {hint}
            </p>
            {preview && (
              <Submit pending="Subiendo…">
                <ImageUp size={16} aria-hidden="true" /> Guardar {noun}
              </Submit>
            )}
          </div>
        )}
      </ActionForm>

      {imageUrl && !preview && (
        <ActionForm action={remove}>
          {() => (
            <>
              <input type="hidden" name="id" value={id} />
              <ConfirmSubmit question={`¿Quitar la ${noun}?`}>
                <Trash2 size={14} aria-hidden="true" /> Quitar {noun}
              </ConfirmSubmit>
            </>
          )}
        </ActionForm>
      )}
    </div>
  );
}

export function PublishButton({ id, status }: { id: string; status: string }) {
  const next = status === "active" ? "inactive" : "active";
  return (
    <ActionForm action={setCourseStatus}>
      {() => (
        <>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={next} />
          <Submit variant={status === "active" ? "ghost" : "primary"} pending="Guardando…">
            {status === "active" ? (
              <>
                <EyeOff size={16} aria-hidden="true" /> Ocultar del catálogo
              </>
            ) : (
              <>
                <Eye size={16} aria-hidden="true" /> Publicar
              </>
            )}
          </Submit>
        </>
      )}
    </ActionForm>
  );
}

export function DeleteCourse({ id, title }: { id: string; title: string }) {
  return (
    <ActionForm action={deleteCourse}>
      {() => (
        <>
          <input type="hidden" name="id" value={id} />
          <ConfirmSubmit question={`¿Borrar “${title}” para siempre? Se borrarán también sus módulos y lecciones. No se puede deshacer.`} pending="Borrando…">
            <Trash2 size={14} aria-hidden="true" /> Borrar curso
          </ConfirmSubmit>
        </>
      )}
    </ActionForm>
  );
}

/** Botón para borrar todos los cursos de demostración de una vez. */
export function DeleteDemoCourses({ count }: { count: number }) {
  return (
    <ActionForm action={deleteDemoCourses}>
      {(state) => (
        <div className="flex flex-wrap items-center gap-3">
          <ConfirmSubmit
            question={`¿Borrar los ${count} cursos demo? Se borran también sus módulos, lecciones e inscripciones de prueba. No se puede deshacer.`}
            pending="Borrando…"
            className="btn btn-ghost btn-sm hover:border-danger"
          >
            <Trash2 size={14} aria-hidden="true" /> Borrar {count} cursos demo
          </ConfirmSubmit>
          {state.status !== "idle" && state.message && <span role="status" className="text-sm text-muted">{state.message}</span>}
        </div>
      )}
    </ActionForm>
  );
}

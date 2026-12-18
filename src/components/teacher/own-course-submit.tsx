"use client";

import { LoaderCircle, Send } from "lucide-react";
import { ActionForm, usePending } from "@/components/admin/form";
import { submitTeacherCourse } from "@/lib/teacher-course-actions";

function SendButton({ disabled }: { disabled?: boolean }) {
  const busy = usePending();
  return (
    <button
      type="submit"
      disabled={disabled || busy}
      onClick={(e) => {
        if (!window.confirm("¿Enviar el curso a revisión? Mientras la academia lo revisa no podrás cambiar sus datos (sí el contenido de las lecciones).")) e.preventDefault();
      }}
      className="btn btn-primary disabled:opacity-50"
    >
      {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
      {busy ? "Enviando…" : "Enviar a revisión"}
    </button>
  );
}

/** Manda el curso a revisión de la academia. */
export function SubmitForReview({ id, disabled }: { id: string; disabled?: boolean }) {
  return (
    <ActionForm action={submitTeacherCourse}>
      {() => (
        <>
          <input type="hidden" name="id" value={id} />
          <SendButton disabled={disabled} />
        </>
      )}
    </ActionForm>
  );
}

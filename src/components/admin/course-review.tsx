"use client";

import { useState } from "react";
import { CheckCircle2, Undo2 } from "lucide-react";
import { ActionForm, Submit, TextArea, TextInput } from "@/components/admin/form";
import { reviewTeacherCourse, setCourseCommission } from "@/lib/admin/review-actions";

/** Decisión del admin sobre un curso de maestro que está en revisión. */
export function ReviewPanel({ id, defaultRate, currentRate }: { id: string; defaultRate: number; currentRate: number | null }) {
  const [decision, setDecision] = useState<"approve" | "changes">("approve");
  return (
    <ActionForm action={reviewTeacherCourse} className="grid gap-4">
      {(state) => (
        <>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="decision" value={decision} />
          <div role="radiogroup" aria-label="Decisión" className="grid grid-cols-2 gap-2">
            {(
              [
                ["approve", "Aprobar y publicar", CheckCircle2],
                ["changes", "Pedir cambios", Undo2],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={decision === key}
                onClick={() => setDecision(key)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong px-3 py-2.5 text-sm font-semibold text-muted aria-checked:border-paper aria-checked:bg-surface-2 aria-checked:text-paper"
              >
                <Icon size={16} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          {decision === "approve" && (
            <TextInput
              name="commission_rate"
              label="Comisión de la academia (%)"
              inputMode="decimal"
              state={state}
              defaultValue={currentRate ?? ""}
              placeholder={String(defaultRate)}
              hint={`Déjalo vacío para usar la general (${defaultRate}%, se cambia en Ajustes).`}
            />
          )}
          <TextArea
            name="notes"
            label={decision === "approve" ? "Nota para el maestro (opcional)" : "Qué debe cambiar el maestro"}
            rows={4}
            state={state}
            placeholder={decision === "approve" ? "Ej. ¡Excelente curso!" : "Ej. La lección 3 no tiene video; agrega una descripción más clara…"}
          />
          <Submit pending="Guardando…">{decision === "approve" ? "Aprobar curso" : "Devolver al maestro"}</Submit>
        </>
      )}
    </ActionForm>
  );
}

/** Comisión de un curso de maestro ya aprobado. */
export function CommissionForm({ id, defaultRate, currentRate }: { id: string; defaultRate: number; currentRate: number | null }) {
  return (
    <ActionForm action={setCourseCommission} className="grid gap-3">
      {(state) => (
        <>
          <input type="hidden" name="id" value={id} />
          <TextInput
            name="commission_rate"
            label="Comisión de la academia (%)"
            inputMode="decimal"
            state={state}
            defaultValue={currentRate ?? ""}
            placeholder={String(defaultRate)}
            hint={`Vacío = la general (${defaultRate}%). Aplica a las ventas nuevas.`}
          />
          <Submit variant="ghost">Guardar comisión</Submit>
        </>
      )}
    </ActionForm>
  );
}

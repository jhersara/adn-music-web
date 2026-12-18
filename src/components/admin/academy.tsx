"use client";

import { ActionForm, Select, Submit, TextArea } from "@/components/admin/form";
import { updateProgramRequest } from "@/lib/admin/academy-actions";
import { PROGRAM_STATUS } from "@/lib/admin/shared";


export function ProgramRequestEditor({ id, status, notes }: { id: string; status: string; notes: string | null }) {
  return (
    <ActionForm action={updateProgramRequest} className="grid gap-3">
      {(state) => (
        <>
          <input type="hidden" name="id" value={id} />
          <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
            <Select name="status" label="Estado" state={state} defaultValue={status} options={PROGRAM_STATUS} />
            <TextArea name="admin_notes" label="Notas internas" rows={2} state={state} defaultValue={notes ?? ""} maxLength={1000} hint="Solo las ve el equipo." />
          </div>
          <div>
            <Submit>Guardar</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

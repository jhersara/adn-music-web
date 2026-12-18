"use client";

import { useState } from "react";
import { ActionForm } from "@/components/teacher/action-form";
import { saveAttendance } from "@/lib/teacher-actions";

type Status = "present" | "absent" | "late" | "excused";
export type RosterRow = { id: string; name: string; status: Status | null; notes: string | null };

const OPTIONS: { v: Status; l: string }[] = [
  { v: "present", l: "Asistió" },
  { v: "late", l: "Llegó tarde" },
  { v: "absent", l: "Faltó" },
  { v: "excused", l: "Excusa" },
];

export function AttendanceForm({ sessionId, roster }: { sessionId: string; roster: RosterRow[] }) {
  const [marks, setMarks] = useState<Record<string, { status: Status | null; notes: string }>>(() =>
    Object.fromEntries(roster.map((r) => [r.id, { status: r.status, notes: r.notes ?? "" }])),
  );
  const records = Object.entries(marks)
    .filter(([, m]) => m.status)
    .map(([studentId, m]) => ({ studentId, status: m.status, notes: m.notes || undefined }));

  return (
    <ActionForm action={saveAttendance} submit="Guardar asistencia" className="grid gap-4" buttonClass="btn btn-primary">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="records" value={JSON.stringify(records)} />
      <button
        type="button"
        className="justify-self-start text-sm font-bold text-brand hover:underline"
        onClick={() => setMarks((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, status: v.status ?? "present" }])))}
      >
        Marcar a los que faltan como «Asistió»
      </button>
      <ul className="grid gap-3">
        {roster.map((r) => (
          <li key={r.id} className="rounded-2xl border border-line p-4">
            <fieldset>
              <legend className="font-bold">{r.name}</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {OPTIONS.map((o) => (
                  <label key={o.v} className="cursor-pointer rounded-full border border-line px-3 py-1.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                    <input
                      type="radio"
                      name={`a-${r.id}`}
                      value={o.v}
                      checked={marks[r.id]?.status === o.v}
                      onChange={() => setMarks((m) => ({ ...m, [r.id]: { ...m[r.id], status: o.v } }))}
                      className="sr-only"
                    />
                    {o.l}
                  </label>
                ))}
              </div>
              <input
                aria-label={`Nota sobre ${r.name}`}
                placeholder="Nota (opcional)"
                maxLength={3000}
                value={marks[r.id]?.notes ?? ""}
                onChange={(e) => setMarks((m) => ({ ...m, [r.id]: { ...m[r.id], notes: e.target.value } }))}
                className="mt-3 h-10 w-full rounded-xl border border-line-strong bg-surface px-3 text-sm focus:border-paper focus:outline-none"
              />
            </fieldset>
          </li>
        ))}
      </ul>
    </ActionForm>
  );
}

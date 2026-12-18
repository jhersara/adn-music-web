"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, Select, Submit, TextInput, Toggle } from "@/components/admin/form";
import { saveDiscount, setDiscountStatus } from "@/lib/admin/people-actions";
import { CURRENCIES } from "@/lib/admin/shared";

export type Discount = {
  id: string;
  code: string;
  type: string;
  value: number;
  currency: string;
  max_uses: number | null;
  max_uses_per_user: number | null;
  current_uses: number;
  valid_from: string | null;
  valid_until: string | null;
  course_ids: string[];
  status: string;
};

const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-CA", { timeZone: "America/Bogota" }) : "");

export function DiscountForm({ discount, courses, onDone }: { discount?: Discount; courses: { id: string; title: string }[]; onDone?: () => void }) {
  const [type, setType] = useState(discount?.type ?? "percentage");
  return (
    <ActionForm action={saveDiscount} onDone={onDone} resetOnSuccess={!discount} className="grid gap-5 rounded-2xl border border-line bg-ink-soft p-5">
      {(state) => (
        <>
          {discount && <input type="hidden" name="id" value={discount.id} />}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextInput
              name="code"
              label="Código"
              state={state}
              defaultValue={discount?.code}
              placeholder="BIENVENIDA20"
              className="uppercase"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <Select
              name="type"
              label="Tipo"
              state={state}
              value={type}
              onChange={(e) => setType(e.target.value)}
              options={[
                { value: "percentage", label: "Porcentaje (%)" },
                { value: "fixed", label: "Valor fijo" },
              ]}
            />
            <TextInput name="value" label={type === "percentage" ? "Porcentaje" : "Valor"} state={state} defaultValue={discount ? String(discount.value) : ""} inputMode="decimal" placeholder={type === "percentage" ? "20" : "50000"} />
            {type === "fixed" ? (
              <Select name="currency" label="Moneda" state={state} defaultValue={discount?.currency ?? "COP"} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
            ) : (
              <input type="hidden" name="currency" value={discount?.currency ?? "COP"} />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextInput name="maxUses" label="Usos en total" type="number" min={1} state={state} defaultValue={discount?.max_uses ? String(discount.max_uses) : ""} hint="Vacío = sin límite." />
            <TextInput name="maxUsesPerUser" label="Usos por persona" type="number" min={1} state={state} defaultValue={String(discount?.max_uses_per_user ?? 1)} />
            <TextInput name="validFrom" label="Desde" type="date" state={state} defaultValue={day(discount?.valid_from ?? null)} />
            <TextInput name="validUntil" label="Hasta" type="date" state={state} defaultValue={day(discount?.valid_until ?? null)} />
          </div>
          {courses.length > 0 && (
            <fieldset className="grid gap-2">
              <legend className="mb-1.5 text-sm font-semibold">Solo para estos cursos</legend>
              <p className="-mt-1 mb-1 text-xs text-muted">Si no marcas ninguno, sirve para todos.</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {courses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-sm hover:border-line-strong">
                    <input type="checkbox" name="courseIds" value={c.id} defaultChecked={discount?.course_ids?.includes(c.id)} className="size-4 accent-[var(--color-brand)]" />
                    <span className="truncate">{c.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <Toggle name="active" label="Activo" description="Los estudiantes pueden usarlo al pagar." defaultChecked={(discount?.status ?? "active") === "active"} />
          <div className="flex gap-2">
            <Submit>{discount ? "Guardar código" : "Crear código"}</Submit>
            {onDone && (
              <button type="button" onClick={onDone} className="btn btn-ghost btn-sm">
                Cancelar
              </button>
            )}
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function NewDiscount({ courses }: { courses: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-primary btn-sm justify-self-start">
        <Plus size={16} aria-hidden="true" /> Nuevo código
      </button>
    );
  }
  return <DiscountForm courses={courses} onDone={() => setOpen(false)} />;
}

export function DiscountRowActions({ discount, courses }: { discount: Discount; courses: { id: string; title: string }[] }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <div className="mt-4">
        <DiscountForm discount={discount} courses={courses} onDone={() => setEditing(false)} />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-paper">
        <Pencil size={14} aria-hidden="true" /> Editar
      </button>
      <ActionForm action={setDiscountStatus}>
        {() => (
          <>
            <input type="hidden" name="id" value={discount.id} />
            <input type="hidden" name="status" value={discount.status === "active" ? "inactive" : "active"} />
            <Submit variant="ghost" pending="…">{discount.status === "active" ? "Pausar" : "Activar"}</Submit>
          </>
        )}
      </ActionForm>
    </div>
  );
}

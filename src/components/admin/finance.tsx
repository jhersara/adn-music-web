"use client";

import { useState } from "react";
import { Banknote, FilePlus2, Pencil, X } from "lucide-react";
import { ActionForm, Select, Submit, TextArea, TextInput } from "@/components/admin/form";
import { generatePayroll, registerPayout, saveContract } from "@/lib/admin/finance-actions";
import { CURRENCIES, money } from "@/lib/admin/shared";

type Teacher = { id: string; name: string; email: string };
export type Contract = {
  id: string;
  teacher_id: string;
  type: string;
  amount: number;
  currency: string;
  status: string;
  start_date: string;
  end_date: string | null;
  notes: string | null;
};

const teacherOptions = (teachers: Teacher[]) => [
  { value: "", label: teachers.length ? "Elige un maestro" : "No hay maestros activos" },
  ...teachers.map((t) => ({ value: t.id, label: `${t.name} · ${t.email}` })),
];

function ContractFields({ teachers, contract, onCancel }: { teachers: Teacher[]; contract?: Contract; onCancel?: () => void }) {
  return (
    <ActionForm action={saveContract} resetOnSuccess={!contract} onDone={onCancel} className="grid gap-4">
      {(state) => (
        <>
          <input type="hidden" name="id" value={contract?.id ?? ""} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {contract ? (
              <input type="hidden" name="teacher_id" value="" />
            ) : (
              <Select name="teacher_id" label="Maestro" state={state} defaultValue="" options={teacherOptions(teachers)} className="xl:col-span-2" />
            )}
            <Select
              name="type"
              label="Modalidad"
              state={state}
              defaultValue={contract?.type ?? "per_class"}
              options={[
                { value: "per_class", label: "Por clase validada" },
                { value: "monthly", label: "Mensualidad fija" },
              ]}
            />
            <TextInput name="amount" label="Valor acordado" inputMode="decimal" state={state} defaultValue={contract?.amount ?? ""} placeholder="Ej. 60000" />
            <Select name="currency" label="Moneda" state={state} defaultValue={contract?.currency ?? "COP"} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
            <TextInput name="start_date" label="Inicio" type="date" state={state} defaultValue={contract?.start_date?.slice(0, 10) ?? ""} />
            <TextInput name="end_date" label="Fin (opcional)" type="date" state={state} defaultValue={contract?.end_date?.slice(0, 10) ?? ""} />
            <Select
              name="status"
              label="Estado"
              state={state}
              defaultValue={contract?.status ?? "active"}
              options={[
                { value: "active", label: "Activo" },
                { value: "inactive", label: "Inactivo" },
                { value: "terminated", label: "Terminado" },
              ]}
            />
          </div>
          <TextArea name="notes" label="Notas (opcional)" rows={2} state={state} defaultValue={contract?.notes ?? ""} maxLength={2000} />
          <div className="flex flex-wrap gap-2">
            <Submit>
              <FilePlus2 size={16} aria-hidden="true" /> {contract ? "Guardar contrato" : "Crear contrato"}
            </Submit>
            {onCancel && (
              <button type="button" onClick={onCancel} className="btn btn-sm btn-ghost">
                <X size={16} aria-hidden="true" /> Cancelar
              </button>
            )}
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function NewContract({ teachers }: { teachers: Teacher[] }) {
  return (
    <div className="rounded-2xl border border-line bg-ink-soft p-5">
      <h2 className="mb-4 text-sm font-bold">Asignar contrato</h2>
      <ContractFields teachers={teachers} />
    </div>
  );
}

export function EditContract({ contract }: { contract: Contract }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-paper">
        <Pencil size={14} aria-hidden="true" /> Editar
      </button>
    );
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Editar contrato">
      <div className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-line bg-ink-soft p-6">
        <h2 className="mb-4 text-base font-bold">Editar contrato</h2>
        <ContractFields teachers={[]} contract={contract} onCancel={() => setOpen(false)} />
      </div>
    </div>
  );
}

export function PayrollForm({ teachers }: { teachers: Teacher[] }) {
  return (
    <ActionForm action={generatePayroll} resetOnSuccess className="rounded-2xl border border-line bg-ink-soft p-5">
      {(state) => (
        <div className="grid gap-4">
          <h2 className="text-sm font-bold">Generar borrador de nómina</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Select name="teacher_id" label="Maestro" state={state} defaultValue="" options={teacherOptions(teachers)} className="xl:col-span-2" />
            <TextInput name="period_start" label="Inicio del periodo" type="date" state={state} />
            <TextInput name="period_end" label="Fin del periodo" type="date" state={state} />
            <TextInput name="deductions" label="Deducciones (opcional)" inputMode="decimal" state={state} placeholder="0" />
          </div>
          <TextArea name="notes" label="Notas (opcional)" rows={2} state={state} maxLength={2000} />
          <div>
            <Submit pending="Calculando…">
              <Banknote size={16} aria-hidden="true" /> Generar borrador
            </Submit>
          </div>
        </div>
      )}
    </ActionForm>
  );
}

const PAYOUT_METHODS = [
  { value: "nequi", label: "Nequi" },
  { value: "bank_transfer", label: "Transferencia bancaria" },
  { value: "cash", label: "Efectivo" },
  { value: "other", label: "Otro" },
];

/** Registrar lo que se le pagó al maestro de su saldo por ventas de cursos y clases 1 a 1. */
export function PayoutButton({ teacherId, teacherName, pending, currency }: { teacherId: string; teacherName: string; pending: number; currency: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
        <Banknote size={14} aria-hidden="true" /> Registrar pago
      </button>
    );
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={`Registrar pago a ${teacherName}`}>
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-ink-soft p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold">Registrar pago a {teacherName}</h2>
            <p className="mt-1 text-sm text-muted">Se le debe {money(pending, currency)}. Registra aquí lo que ya le pagaste por fuera (Nequi, banco…).</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong">
            <X size={16} aria-hidden="true" />
            <span className="sr-only">Cerrar</span>
          </button>
        </div>
        <ActionForm action={registerPayout} onDone={() => setOpen(false)} className="grid gap-4">
          {(state) => (
            <>
              <input type="hidden" name="teacher_id" value={teacherId} />
              <TextInput name="amount" label={`Valor pagado (${currency})`} inputMode="decimal" state={state} defaultValue={String(Number(pending)).replace(".", ",")} required />
              <Select name="method" label="Cómo le pagaste" state={state} defaultValue="nequi" options={PAYOUT_METHODS} />
              <TextInput name="reference" label="Referencia o comprobante (opcional)" state={state} placeholder="Ej. número de transacción" />
              <TextArea name="notes" label="Nota (opcional)" rows={2} state={state} maxLength={500} />
              <div>
                <Submit pending="Registrando…">
                  <Banknote size={16} aria-hidden="true" /> Registrar pago
                </Submit>
              </div>
            </>
          )}
        </ActionForm>
      </div>
    </div>
  );
}

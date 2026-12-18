"use client";

import { useMemo, useState } from "react";
import { Plus, Video, X } from "lucide-react";
import { ActionForm, Select, Submit, TextArea, TextInput } from "@/components/admin/form";
import { createMeetingRoom } from "@/lib/admin/meeting-actions";

type Person = { id: string; name: string; email: string; role: string };
const ROLE: Record<string, string> = { student: "Estudiante", teacher: "Maestro", admin: "Admin" };

/** Lista de invitados con búsqueda. Cada casilla marcada se envía como `participants`. */
function ParticipantPicker({ people }: { people: Person[] }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const visible = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? people.filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(n)) : people;
  }, [q, people]);
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-sm font-semibold">
        Invitados <span className="font-normal text-muted">({picked.size} elegidos)</span>
      </legend>
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="participants" value={id} />
      ))}
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar por nombre o correo"
        aria-label="Buscar invitados"
        className="h-10 rounded-xl border border-line-strong bg-surface px-3.5 text-sm placeholder:text-muted-2 focus:border-paper focus:outline-none"
      />
      <div className="flex gap-3 text-xs">
        <button type="button" className="font-semibold text-muted hover:text-paper" onClick={() => setPicked(new Set([...picked, ...visible.map((p) => p.id)]))}>
          Marcar los {visible.length} visibles
        </button>
        <button type="button" className="font-semibold text-muted hover:text-paper" onClick={() => setPicked(new Set())}>
          Quitar todos
        </button>
      </div>
      <ul className="max-h-64 overflow-y-auto rounded-xl border border-line">
        {visible.map((p) => (
          <li key={p.id} className="border-b border-line last:border-0">
            <label className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-surface">
              <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} className="size-4 accent-[var(--color-brand)]" />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{p.name}</span> <span className="text-muted">· {p.email}</span>
              </span>
              <span className="text-xs text-muted">{ROLE[p.role] ?? p.role}</span>
            </label>
          </li>
        ))}
        {visible.length === 0 && <li className="px-3.5 py-3 text-sm text-muted">Nadie coincide con la búsqueda.</li>}
      </ul>
    </fieldset>
  );
}

export function NewMeetingRoom({ people, hosts }: { people: Person[]; hosts: Person[] }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-sm btn-primary">
        <Plus size={16} aria-hidden="true" /> Nueva sala
      </button>
    );
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Nueva sala de reunión" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-ink-soft p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-bold">Nueva sala de reunión</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="grid size-9 place-items-center rounded-lg text-muted hover:text-paper">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ActionForm action={createMeetingRoom} onDone={() => setOpen(false)} className="grid gap-4">
          {(state) => (
            <>
              <TextInput name="name" label="Nombre" state={state} maxLength={160} placeholder="Ej. Reunión de maestros — enero" autoFocus />
              <TextArea name="description" label="Descripción (opcional)" rows={2} state={state} maxLength={4000} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput name="starts_at" label="Empieza (hora Colombia)" type="datetime-local" state={state} />
                <TextInput name="ends_at" label="Termina (opcional)" type="datetime-local" state={state} />
                <Select
                  name="host_id"
                  label="Anfitrión"
                  state={state}
                  defaultValue=""
                  options={[{ value: "", label: "Elige quién dirige" }, ...hosts.map((h) => ({ value: h.id, label: `${h.name} (${ROLE[h.role]})` }))]}
                />
                <Select
                  name="admission_mode"
                  label="Entrada"
                  state={state}
                  defaultValue="automatic"
                  options={[
                    { value: "automatic", label: "Los invitados entran directo" },
                    { value: "manual", label: "El anfitrión aprueba a cada uno" },
                  ]}
                />
              </div>
              <ParticipantPicker people={people} />
              <div>
                <Submit pending="Creando…">
                  <Video size={16} aria-hidden="true" /> Crear sala
                </Submit>
              </div>
            </>
          )}
        </ActionForm>
      </div>
    </div>
  );
}

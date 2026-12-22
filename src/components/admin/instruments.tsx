"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActionForm, ConfirmSubmit, Submit, TextInput, Toggle } from "@/components/admin/form";
import { deleteInstrument, saveInstrument } from "@/lib/admin/instrument-actions";
import { slugify } from "@/lib/admin/shared";

/** Crear un instrumento: solo el nombre; después se le sube la foto. */
export function NewInstrumentForm() {
  return (
    <ActionForm action={saveInstrument} className="flex flex-col gap-3 sm:flex-row sm:items-start">
      {(state) => (
        <>
          <TextInput name="name" label="Nombre del instrumento" state={state} required maxLength={40} placeholder="Ej. Violín" className="flex-1" />
          <Submit pending="Creando…" className="sm:mt-7">
            <Plus size={16} aria-hidden="true" /> Agregar
          </Submit>
        </>
      )}
    </ActionForm>
  );
}

export type InstrumentValues = { id: string; slug: string; name: string; sort_order: number; visible: boolean };

export function InstrumentForm({ instrument: i }: { instrument: InstrumentValues }) {
  const [slug, setSlug] = useState(i.slug);
  return (
    <ActionForm action={saveInstrument} className="grid gap-5">
      {(state) => (
        <>
          <input type="hidden" name="id" value={i.id} />
          <TextInput name="name" label="Nombre" state={state} required maxLength={40} defaultValue={i.name} hint="Así aparece debajo del círculo en la página de cursos." />
          <TextInput
            name="slug"
            label="Dirección del filtro"
            state={state}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            spellCheck={false}
            hint={`adnmusicacademy.com/cursos?instrumento=${slugify(slug) || "…"}`}
          />
          <TextInput
            name="sort_order"
            label="Orden"
            state={state}
            type="number"
            min={0}
            max={9999}
            step={1}
            defaultValue={i.sort_order}
            hint="Los números más bajos salen primero (de izquierda a derecha)."
          />
          <Toggle name="visible" label="Visible en la página de cursos" description="Si lo apagas, el círculo se oculta, pero sus cursos siguen en el catálogo." defaultChecked={i.visible} />
          <div>
            <Submit>Guardar cambios</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function DeleteInstrument({ id, name }: { id: string; name: string }) {
  return (
    <ActionForm action={deleteInstrument}>
      {() => (
        <>
          <input type="hidden" name="id" value={id} />
          <ConfirmSubmit question={`¿Borrar el instrumento «${name}»? Esto no se puede deshacer.`} pending="Borrando…">
            <Trash2 size={14} aria-hidden="true" /> Borrar instrumento
          </ConfirmSubmit>
        </>
      )}
    </ActionForm>
  );
}

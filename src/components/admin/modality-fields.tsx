"use client";

import { useId, useState } from "react";
import { Select, TextArea, TextInput } from "@/components/admin/form";
import type { ActionState } from "@/lib/admin/shared";
import { type CourseOffer, type EnabledModalities, MODALITIES, type ModalityKey } from "@/lib/modalities";

const NOTE_HINT: Record<ModalityKey, string> = {
  recorded: "Ej. Pago único · acceso a todas las clases",
  private: "Ej. Por clase · o paquete de 4 clases",
  group: "Ej. Mensual · 8 clases",
};

/** Interruptor accesible (checkbox con aspecto de switch). */
function Switch({ id, name, checked, onChange, children }: { id: string; name: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
      <input id={id} name={name} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-surface-3 transition-colors peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-paper after:transition-transform peer-checked:after:translate-x-4"
      />
      {children}
    </label>
  );
}

/** Una tarjeta de modalidad: si se ofrece, su precio (o gratis), el precio normal tachado, una nota y los beneficios. */
function ModalityRow({
  m,
  c,
  state,
  globallyOn,
  netNote,
}: {
  m: (typeof MODALITIES)[number];
  c: CourseOffer;
  state: ActionState;
  globallyOn: boolean;
  netNote?: (price: number) => string | null;
}) {
  const price = c[`price_${m.key}`];
  const [on, setOn] = useState(c[`offers_${m.key}`]);
  const [free, setFree] = useState(price != null && Number(price) === 0);
  const [value, setValue] = useState(price != null && Number(price) > 0 ? String(price) : "");
  const id = useId();
  const net = netNote && !free ? netNote(Number(value.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0) : null;
  const list = c[`list_price_${m.key}`];

  return (
    <div className={`rounded-2xl border p-4 sm:col-span-2 ${on ? "border-line-strong bg-surface" : "border-line"}`}>
      <Switch id={`${id}-on`} name={`offers_${m.key}`} checked={on} onChange={setOn}>
        <span className="grid gap-0.5">
          <span className="text-sm font-semibold">{m.title}</span>
          <span className="text-xs text-muted">
            {m.blurb}
            {!globallyOn && <strong className="text-danger"> Está apagada en Ajustes: no se muestra en la web.</strong>}
          </span>
        </span>
      </Switch>
      {on && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="grid content-start gap-3">
            {free ? (
              <>
                <input type="hidden" name={`price_${m.key}`} value="0" />
                <p className="rounded-xl border border-brand/40 bg-brand-soft px-3.5 py-2.5 text-sm font-bold">Esta modalidad es gratis.</p>
              </>
            ) : (
              <TextInput
                name={`price_${m.key}`}
                label="Precio"
                state={state}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                inputMode="decimal"
                required
                hint={net ?? undefined}
              />
            )}
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                name={`free_${m.key}`}
                checked={free}
                onChange={(e) => setFree(e.target.checked)}
                className="size-4 accent-[var(--color-brand)]"
              />
              Gratis
            </label>
          </div>
          <TextInput
            name={`list_price_${m.key}`}
            label="Precio normal (opcional)"
            state={state}
            defaultValue={list != null ? String(list) : ""}
            inputMode="decimal"
            hint={free ? "Sale tachado junto a «Gratis», para que se vea lo que se ahorra." : "Sale tachado encima del precio, como oferta. Debe ser mayor."}
          />
          <TextInput
            name={`note_${m.key}`}
            label="Detalle del precio (opcional)"
            state={state}
            defaultValue={c[`note_${m.key}`] ?? ""}
            maxLength={60}
            placeholder={free ? "Ej. para empezar" : NOTE_HINT[m.key]}
            className="sm:col-span-2"
          />
          <TextArea
            name={`points_${m.key}`}
            label="Beneficios de la tarjeta"
            state={state}
            defaultValue={c[`points_${m.key}`] ?? ""}
            rows={3}
            placeholder={m.points}
            hint="Uno por línea (máximo 8). Si lo dejas vacío, salen los del ejemplo."
            className="sm:col-span-2"
          />
        </div>
      )}
    </div>
  );
}

/** Sección "Modalidades y precios" del formulario de un curso. */
export function ModalityFields({
  c,
  state,
  enabled,
  netNote,
}: {
  c: CourseOffer;
  state: ActionState;
  enabled: EnabledModalities;
  /** Solo para el maestro: cuánto recibe por venta según la comisión. */
  netNote?: (price: number) => string | null;
}) {
  return (
    <>
      {MODALITIES.map((m) => (
        <ModalityRow key={m.key} m={m} c={c} state={state} globallyOn={enabled[m.key]} netNote={netNote} />
      ))}
      {state?.fields?.offers?.[0] && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">
          {state.fields.offers[0]}
        </p>
      )}
      <Select
        name="recommended_modality"
        label="Tarjeta destacada"
        state={state}
        defaultValue={c.recommended_modality ?? ""}
        options={[{ value: "", label: "Automática (grupal en vivo si se ofrece)" }, ...MODALITIES.map((m) => ({ value: m.key, label: m.title }))]}
        hint="Sale en naranja con la etiqueta «Recomendado»."
      />
    </>
  );
}

export const EMPTY_OFFER: CourseOffer = {
  offers_recorded: false,
  price_recorded: null,
  list_price_recorded: null,
  note_recorded: null,
  points_recorded: null,
  offers_private: false,
  price_private: null,
  list_price_private: null,
  note_private: null,
  points_private: null,
  offers_group: true,
  price_group: null,
  list_price_group: null,
  note_group: null,
  points_group: null,
  recommended_modality: null,
};

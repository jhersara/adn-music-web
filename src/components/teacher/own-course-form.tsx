"use client";

import { useState } from "react";
import { ActionForm, Select, Submit, TextArea, TextInput } from "@/components/admin/form";
import { saveTeacherCourse } from "@/lib/teacher-course-actions";
import { CATEGORY_OPTIONS, LEVEL_OPTIONS, MODE_OPTIONS, money } from "@/lib/admin/shared";

export type OwnCourseValues = {
  id?: string;
  title: string;
  short_description: string | null;
  description: string;
  price: number;
  category: string;
  level: string;
  mode: string;
  instrument: string | null;
  duration: string | null;
};

const EMPTY: OwnCourseValues = {
  title: "",
  short_description: "",
  description: "",
  price: 0,
  category: "voice",
  level: "all",
  mode: "recorded",
  instrument: "",
  duration: "",
};

const toNumber = (v: string) => Number(v.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;

/** Datos del curso propio del maestro. Muestra cuánto recibe por cada venta según la comisión de la academia. */
export function OwnCourseForm({ course, currency, commission }: { course?: OwnCourseValues; currency: string; commission: number }) {
  const c = course ?? EMPTY;
  const [price, setPrice] = useState(String(c.price || ""));
  const gross = toNumber(price);
  const net = Math.round(gross * (100 - commission)) / 100;

  return (
    <ActionForm action={saveTeacherCourse} className="grid gap-6">
      {(state) => (
        <>
          {c.id && <input type="hidden" name="id" value={c.id} />}
          <TextInput name="title" label="Nombre del curso" state={state} defaultValue={c.title} required placeholder="Ej. Técnica vocal desde cero" />
          <TextInput name="short_description" label="Resumen (una frase)" state={state} defaultValue={c.short_description ?? ""} hint="Sale en la tarjeta del catálogo. Máximo 240 caracteres." />
          <TextArea name="description" label="Descripción completa" state={state} defaultValue={c.description} rows={6} hint="Qué va a aprender el estudiante, para quién es y qué necesita." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="category" label="Instrumento o área" state={state} defaultValue={c.category} options={CATEGORY_OPTIONS} />
            <TextInput name="instrument" label="Detalle (opcional)" state={state} defaultValue={c.instrument ?? ""} placeholder="Ej. Piano clásico" />
            <Select name="level" label="Nivel" state={state} defaultValue={c.level} options={LEVEL_OPTIONS} />
            <Select name="mode" label="Modalidad" state={state} defaultValue={c.mode} options={MODE_OPTIONS} />
            <TextInput name="duration" label="Duración" state={state} defaultValue={c.duration ?? ""} placeholder="Ej. 8 semanas" className="sm:col-span-2" />
          </div>
          <div className="grid gap-4 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-[1fr_1.2fr] sm:items-end">
            <div className="grid gap-1.5">
              <label htmlFor="own-price" className="text-sm font-semibold">
                Precio ({currency})
              </label>
              <input
                id="own-price"
                name="price"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                aria-invalid={state.fields?.price ? true : undefined}
                aria-describedby="own-price-help"
                className="h-11 w-full rounded-xl border border-line-strong bg-ink px-3.5 text-[15px] focus:border-paper focus:outline-none aria-[invalid=true]:border-danger"
              />
              {state.fields?.price && <p className="text-xs text-danger">{state.fields.price[0]}</p>}
            </div>
            <p id="own-price-help" className="text-sm text-muted">
              {gross > 0 ? (
                <>
                  Por cada venta recibes <strong className="text-paper">{money(net, currency)}</strong>. La academia se queda con el {commission}% (
                  {money(gross - net, currency)}). Pon 0 si el curso es gratis.
                </>
              ) : (
                <>La academia se queda con el {commission}% de cada venta. Pon 0 si el curso es gratis.</>
              )}
            </p>
          </div>
          <div>
            <Submit>{c.id ? "Guardar datos" : "Crear curso"}</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}


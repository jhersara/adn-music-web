"use client";

import { ActionForm, Select, Submit, TextArea, TextInput } from "@/components/admin/form";
import { EMPTY_OFFER, ModalityFields } from "@/components/admin/modality-fields";
import { saveTeacherCourse } from "@/lib/teacher-course-actions";
import { CATEGORY_OPTIONS, LEVEL_OPTIONS, money } from "@/lib/admin/shared";
import type { CourseOffer, EnabledModalities } from "@/lib/modalities";

export type OwnCourseValues = CourseOffer & {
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
  ...EMPTY_OFFER,
};

/** Datos del curso propio del maestro. En cada modalidad muestra cuánto recibe por venta según la comisión de la academia. */
export function OwnCourseForm({
  course,
  currency,
  commission,
  enabled,
}: {
  course?: OwnCourseValues;
  currency: string;
  commission: number;
  enabled: EnabledModalities;
}) {
  const c = course ?? EMPTY;
  const netNote = (gross: number) => {
    if (gross <= 0) return `La academia se queda con el ${commission}% de cada venta.`;
    const net = Math.round(gross * (100 - commission)) / 100;
    return `Por cada venta recibes ${money(net, currency)} (la academia se queda con el ${commission}%).`;
  };

  return (
    <ActionForm action={saveTeacherCourse} className="grid gap-6">
      {(state) => (
        <>
          {c.id && <input type="hidden" name="id" value={c.id} />}
          <input type="hidden" name="mode" value={c.mode} />
          <TextInput name="title" label="Nombre del curso" state={state} defaultValue={c.title} required placeholder="Ej. Técnica vocal desde cero" />
          <TextInput name="short_description" label="Resumen (una frase)" state={state} defaultValue={c.short_description ?? ""} hint="Sale en la tarjeta del catálogo. Máximo 240 caracteres." />
          <TextArea name="description" label="Descripción completa" state={state} defaultValue={c.description} rows={6} hint="Qué va a aprender el estudiante, para quién es y qué necesita." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="category" label="Instrumento o área" state={state} defaultValue={c.category} options={CATEGORY_OPTIONS} />
            <TextInput name="instrument" label="Detalle (opcional)" state={state} defaultValue={c.instrument ?? ""} placeholder="Ej. Piano clásico" />
            <Select name="level" label="Nivel" state={state} defaultValue={c.level} options={LEVEL_OPTIONS} />
            <TextInput name="duration" label="Duración" state={state} defaultValue={c.duration ?? ""} placeholder="Ej. 8 semanas" />
          </div>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-1 text-sm font-bold">Modalidades y precios ({currency})</legend>
            <p className="text-sm text-muted sm:col-span-2">
              Enciende las formas en que se puede tomar tu curso. Cada una sale como una tarjeta con su precio y sus beneficios. Escribe el valor sin puntos ni decimales.
            </p>
            <ModalityFields c={c} state={state} enabled={enabled} netNote={netNote} />
          </fieldset>
          <div>
            <Submit>{c.id ? "Guardar datos" : "Crear curso"}</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

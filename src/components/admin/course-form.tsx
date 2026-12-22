"use client";

import { useState } from "react";
import { ActionForm, Select, Submit, TextArea, TextInput, Toggle } from "@/components/admin/form";
import { saveCourse } from "@/lib/admin/course-actions";
import { CURRENCIES, LEVEL_OPTIONS, slugify } from "@/lib/admin/shared";
import { type CourseOffer, type EnabledModalities } from "@/lib/modalities";
import { EMPTY_OFFER, ModalityFields } from "@/components/admin/modality-fields";
import { mainCategory } from "@/lib/category";

export type CourseFormValues = CourseOffer & {
  id?: string;
  title: string;
  slug: string | null;
  short_description: string | null;
  description: string;
  price: number;
  compare_at_price: number | null;
  promotion_ends_at: string | null;
  currency: string;
  category: string;
  level: string;
  mode: string;
  instrument: string | null;
  duration: string | null;
  teacher_id: string | null;
  sort_order: number;
  featured: boolean;
  enrollment_open: boolean;
  status: string;
};

const EMPTY: CourseFormValues = {
  title: "",
  slug: "",
  short_description: "",
  description: "",
  price: 0,
  compare_at_price: null,
  promotion_ends_at: null,
  currency: "COP",
  category: "voice",
  level: "all",
  mode: "live",
  instrument: "",
  duration: "",
  teacher_id: null,
  sort_order: 0,
  featured: false,
  enrollment_open: true,
  status: "inactive",
  ...EMPTY_OFFER,
};

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-5 border-t border-line pt-6 first:border-t-0 first:pt-0 md:grid-cols-[220px_1fr] md:gap-8">
      <legend className="sr-only">{title}</legend>
      <div>
        <p className="text-sm font-bold">{title}</p>
        {description && <p className="mt-1 text-xs text-muted">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export type InstrumentOption = { slug: string; name: string; category: string | null; visible: boolean };

export function CourseForm({
  course,
  teachers,
  instruments,
  enabled,
}: {
  course?: CourseFormValues;
  teachers: { id: string; name: string }[];
  instruments: InstrumentOption[];
  enabled: EnabledModalities;
}) {
  const c = course ?? EMPTY;
  // Instrumento actual: el elegido o, en cursos de antes, el de su categoría.
  const currentInstrument = course
    ? (instruments.find((i) => i.slug === c.instrument) ?? (c.category === "other" ? undefined : instruments.find((i) => i.category === mainCategory(c.category))))?.slug ?? ""
    : (instruments.find((i) => i.visible)?.slug ?? "");
  const [title, setTitle] = useState(c.title);
  const [slugTouched, setSlugTouched] = useState(Boolean(c.id));
  const [slug, setSlug] = useState(c.slug ?? "");
  const shownSlug = slugTouched ? slug : slugify(title);

  return (
    <ActionForm action={saveCourse} className="grid gap-8">
      {(state) => (
        <>
          {c.id && <input type="hidden" name="id" value={c.id} />}

          <Section title="Información" description="Lo que verá el estudiante en el catálogo y en la página del curso.">
            <TextInput
              name="title"
              label="Título"
              state={state}
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="sm:col-span-2"
              placeholder="Canto desde cero"
            />
            <TextInput
              name="slug"
              label="Dirección web"
              state={state}
              value={shownSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              hint={`adnmusic.co/cursos/${shownSlug || "…"}`}
              className="sm:col-span-2"
              spellCheck={false}
            />
            <TextInput
              name="short_description"
              label="Resumen corto"
              state={state}
              defaultValue={c.short_description ?? ""}
              maxLength={240}
              hint="Una frase. Aparece en la tarjeta del catálogo."
              className="sm:col-span-2"
            />
            <TextArea
              name="description"
              label="Descripción completa"
              state={state}
              defaultValue={c.description}
              rows={8}
              hint="Qué aprenderá, para quién es y cómo son las clases. Puedes usar saltos de línea."
              className="sm:col-span-2"
            />
          </Section>

          <Section title="Clasificación" description="Sirve para los filtros del catálogo.">
            <Select
              name="instrument"
              label="Instrumento"
              state={state}
              defaultValue={currentInstrument}
              options={[
                ...instruments.map((i) => ({ value: i.slug, label: i.visible ? i.name : `${i.name} (oculto)` })),
                { value: "", label: "Ninguno (Otro)" },
              ]}
              hint={
                <>
                  ¿Falta uno?{" "}
                  <a href="/admin/cursos/instrumentos" target="_blank" className="font-semibold text-paper underline">
                    Agrégalo en Instrumentos
                  </a>
                  .
                </>
              }
            />
            <Select name="level" label="Nivel" state={state} defaultValue={c.level} options={LEVEL_OPTIONS} />
            <TextInput name="duration" label="Duración" state={state} defaultValue={c.duration ?? ""} placeholder="Ej. 8 semanas · 2 clases por semana" />
            <Select
              name="teacher_id"
              label="Maestro"
              state={state}
              defaultValue={c.teacher_id ?? ""}
              options={[{ value: "", label: "Sin asignar" }, ...teachers.map((t) => ({ value: t.id, label: t.name }))]}
              hint={teachers.length ? undefined : "Aún no hay maestros. Cambia el rol de un usuario a Maestro."}
            />
          </Section>

          <Section
            title="Modalidades y precios"
            description="Enciende las formas en que se puede tomar este curso. Cada una sale como una tarjeta con su precio en la página del curso. En pesos colombianos escribe el valor sin puntos ni decimales."
          >
            <ModalityFields c={c} state={state} enabled={enabled} />
            <Select name="currency" label="Moneda" state={state} defaultValue={c.currency} options={CURRENCIES.map((v) => ({ value: v, label: v }))} />
            <TextInput
              name="promotion_ends_at"
              label="La oferta termina"
              type="date"
              state={state}
              defaultValue={c.promotion_ends_at ? c.promotion_ends_at.slice(0, 10) : ""}
            />
          </Section>

          <Section title="Publicación">
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
              {["active", "inactive"].includes(c.status) && (
                <Toggle name="publish" label="Publicado" description="Visible en el catálogo." defaultChecked={c.status === "active"} />
              )}
              <Toggle
                name="enrollment_open"
                label="Inscripciones abiertas"
                description="Si lo apagas, el curso se ve con la etiqueta «Inscripciones pronto» y nadie puede inscribirse."
                defaultChecked={c.enrollment_open}
              />
              <Toggle name="featured" label="Destacado" description="Aparece primero y en la página de inicio." defaultChecked={c.featured} />
            </div>
            <TextInput
              name="sort_order"
              label="Orden en el catálogo"
              type="number"
              min={0}
              max={9999}
              state={state}
              defaultValue={String(c.sort_order)}
              hint="Los números menores salen primero."
            />
          </Section>

          <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-line bg-ink/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
            <Submit>{c.id ? "Guardar cambios" : "Crear curso"}</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

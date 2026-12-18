"use client";

import Image from "next/image";
import { useState, useTransition, type ReactNode } from "react";
import { ChevronDown, ImageUp, LoaderCircle, RotateCcw } from "lucide-react";
import { ActionForm, Select, Submit, TextArea, TextInput, Toggle } from "@/components/admin/form";
import { saveHomeSections, uploadSiteImage } from "@/lib/admin/site-actions";
import type { ActionState } from "@/lib/admin/shared";
import { SECTION_DEFAULTS, type HomeSections } from "@/lib/home-sections";

/** Foto de una tarjeta: vista previa, subir una nueva o volver a la original. */
function PhotoField({ name, value, fallback, state }: { name: string; value: string; fallback: string; state: ActionState }) {
  const [url, setUrl] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fieldError = error ?? state.fields?.[name]?.[0];

  return (
    <div className="grid gap-2">
      <p className="text-sm font-semibold">Foto</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-2">
          <Image src={url} alt="" fill sizes="80px" className="object-cover" />
          {pending && (
            <span className="absolute inset-0 grid place-items-center bg-ink/70">
              <LoaderCircle size={20} className="animate-spin" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="btn btn-ghost btn-sm cursor-pointer">
            <ImageUp size={15} aria-hidden="true" /> {pending ? "Subiendo…" : "Cambiar foto"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              disabled={pending}
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (!file) return;
                setError(null);
                const data = new FormData();
                data.set("file", file);
                start(async () => {
                  const res = await uploadSiteImage(data);
                  if (res.url) setUrl(res.url);
                  else setError(res.error ?? "No se pudo subir la imagen.");
                });
              }}
            />
          </label>
          {url !== fallback && (
            <button type="button" onClick={() => setUrl(fallback)} className="btn btn-ghost btn-sm">
              <RotateCcw size={15} aria-hidden="true" /> Usar la original
            </button>
          )}
        </div>
      </div>
      <input type="hidden" name={name} value={url} />
      {fieldError ? <p className="text-xs text-danger">{fieldError}</p> : <p className="text-xs text-muted">JPG, PNG o WebP de hasta 4 MB. Se ve mejor vertical. Guarda los cambios después de subirla.</p>}
    </div>
  );
}

/** Bloque plegable para cada tarjeta, para que el formulario no sea eterno. */
function CardBox({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-2xl border border-line bg-surface/50 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm font-bold">
        {title}
        <ChevronDown size={16} className="text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="grid gap-4 border-t border-line p-4">{children}</div>
    </details>
  );
}

function Group({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-5 border-t border-line pt-6 first:border-t-0 first:pt-0 md:grid-cols-[220px_1fr] md:gap-8">
      <legend className="sr-only">{title}</legend>
      <div>
        <p className="text-sm font-bold">{title}</p>
        {description && <p className="mt-1 text-xs text-muted">{description}</p>}
      </div>
      <div className="grid gap-4">{children}</div>
    </fieldset>
  );
}

function Heading({ prefix, value, state, body = true }: { prefix: string; value: { eyebrow: string; title: string; body: string }; state: ActionState; body?: boolean }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <TextInput name={`${prefix}.eyebrow`} label="Etiqueta naranja" state={state} defaultValue={value.eyebrow} maxLength={40} hint="Opcional." />
        <TextInput name={`${prefix}.title`} label="Título" state={state} defaultValue={value.title} maxLength={80} />
      </div>
      {body && <TextArea name={`${prefix}.body`} label="Texto de apoyo" state={state} defaultValue={value.body} rows={2} maxLength={300} hint="Opcional." />}
    </>
  );
}

const MODES = [
  { value: "recorded", label: "Cursos grabados" },
  { value: "live", label: "Cursos en vivo" },
  { value: "none", label: "No calcular" },
];

export function HomeSectionsForm({ sections }: { sections: HomeSections }) {
  return (
    <ActionForm action={saveHomeSections} className="grid gap-8">
      {(state) => (
        <>
          <Group title="Secciones visibles" description="Las otras secciones (cursos, maestros, programas) se prenden y apagan arriba.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle name="show_learn" label="Lo que puedes aprender" description="Tarjetas inclinadas de áreas" defaultChecked={sections.show_learn} />
              <Toggle name="show_plans" label="Formas de aprender" description="Tarjetas con precios" defaultChecked={sections.show_plans} />
            </div>
          </Group>

          <Group title="Lo que puedes aprender" description="Tarjetas inclinadas que se deslizan. Apaga las que no quieras mostrar.">
            <Heading prefix="learn" value={sections.learn} state={state} />
            {sections.learn.cards.map((c, i) => (
              <CardBox key={i} title={`Tarjeta ${i + 1} · ${c.name || "sin nombre"}`}>
                <Toggle name={`learn.cards.${i}.visible`} label="Mostrar esta tarjeta" defaultChecked={c.visible} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput name={`learn.cards.${i}.name`} label="Nombre" state={state} defaultValue={c.name} maxLength={40} />
                  <TextInput name={`learn.cards.${i}.note`} label="Frase corta" state={state} defaultValue={c.note} maxLength={90} />
                </div>
                <TextInput name={`learn.cards.${i}.href`} label="Lleva a" state={state} defaultValue={c.href} spellCheck={false} hint="Ej. /cursos?instrumento=piano" />
                <PhotoField name={`learn.cards.${i}.photo`} value={c.photo} fallback={SECTION_DEFAULTS.learn.cards[i].photo} state={state} />
              </CardBox>
            ))}
          </Group>

          <Group title="Cursos destacados" description="Muestra los cursos marcados como destacados; si no hay, los primeros del catálogo.">
            <Heading prefix="courses" value={sections.courses} state={state} />
          </Group>

          <Group title="Formas de aprender" description="Tarjetas con precio. Si dejas el precio vacío, se calcula solo con el curso más barato de ese tipo.">
            <Heading prefix="plans" value={sections.plans} state={state} />
            {sections.plans.cards.map((p, i) => (
              <CardBox key={i} title={`Tarjeta ${i + 1} · ${p.name || "sin nombre"}`}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Toggle name={`plans.cards.${i}.visible`} label="Mostrar esta tarjeta" defaultChecked={p.visible} />
                  <Toggle name={`plans.cards.${i}.featured`} label="Resaltar en naranja" description="Como recomendada" defaultChecked={p.featured} />
                </div>
                <TextInput name={`plans.cards.${i}.name`} label="Nombre" state={state} defaultValue={p.name} maxLength={40} />
                <TextArea name={`plans.cards.${i}.body`} label="Descripción" state={state} defaultValue={p.body} rows={2} maxLength={300} />
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextInput name={`plans.cards.${i}.price`} label="Precio" state={state} defaultValue={p.price} maxLength={30} placeholder="Automático" hint="Ej. $180.000" />
                  <TextInput name={`plans.cards.${i}.per`} label="Después del precio" state={state} defaultValue={p.per} maxLength={30} hint="Ej. al mes" />
                  <Select name={`plans.cards.${i}.mode`} label="Precio automático con" state={state} defaultValue={p.mode} options={MODES} />
                </div>
                <TextArea name={`plans.cards.${i}.points`} label="Lo que incluye" state={state} defaultValue={p.points} rows={3} maxLength={300} hint="Una cosa por línea." />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput name={`plans.cards.${i}.cta`} label="Texto del botón" state={state} defaultValue={p.cta} maxLength={40} />
                  <TextInput name={`plans.cards.${i}.href`} label="Lleva a" state={state} defaultValue={p.href} spellCheck={false} hint="Vacío: WhatsApp de la academia." />
                </div>
                <PhotoField name={`plans.cards.${i}.photo`} value={p.photo} fallback={SECTION_DEFAULTS.plans.cards[i].photo} state={state} />
              </CardBox>
            ))}
          </Group>

          <Group title="Maestros" description="El primer maestro (verificado o con más reseñas) sale destacado en naranja.">
            <Heading prefix="teachers" value={sections.teachers} state={state} />
          </Group>

          <Group title="Programas especiales" description="Foto a un lado y texto al otro.">
            <Heading prefix="programs" value={sections.programs} state={state} />
            {sections.programs.items.map((p, i) => (
              <CardBox key={i} title={`Programa ${i + 1} · ${p.title || "sin título"}`}>
                <Toggle name={`programs.items.${i}.visible`} label="Mostrar este programa" defaultChecked={p.visible} />
                <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
                  <TextInput name={`programs.items.${i}.kicker`} label="Etiqueta" state={state} defaultValue={p.kicker} maxLength={40} />
                  <TextInput name={`programs.items.${i}.title`} label="Título" state={state} defaultValue={p.title} maxLength={80} />
                </div>
                <TextArea name={`programs.items.${i}.body`} label="Texto" state={state} defaultValue={p.body} rows={2} maxLength={300} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput name={`programs.items.${i}.cta`} label="Texto del botón" state={state} defaultValue={p.cta} maxLength={40} />
                  <TextInput name={`programs.items.${i}.href`} label="Lleva a" state={state} defaultValue={p.href} spellCheck={false} hint="Vacío: sin botón." />
                </div>
                <PhotoField name={`programs.items.${i}.photo`} value={p.photo} fallback={SECTION_DEFAULTS.programs.items[i].photo} state={state} />
              </CardBox>
            ))}
          </Group>

          <div className="sticky bottom-0 -mx-4 flex justify-end border-t border-line bg-ink/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
            <Submit>Guardar y publicar</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

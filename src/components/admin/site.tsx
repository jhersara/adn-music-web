"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ActionForm, ConfirmSubmit, Select, Submit, TextArea, TextInput, Toggle } from "@/components/admin/form";
import { deleteAnnouncement, saveAnnouncement, saveHomepage, saveSettings } from "@/lib/admin/site-actions";
import { CURRENCIES } from "@/lib/admin/shared";

export type Homepage = {
  hero_title: string;
  hero_subtitle: string;
  hero_cta_label: string;
  hero_cta_url: string;
  benefits_title: string;
  benefits_body: string;
  meta_title: string;
  meta_description: string;
  show_announcement_bar: boolean;
  show_featured_courses: boolean;
  show_benefits: boolean;
  show_how_it_works: boolean;
  show_teachers: boolean;
  show_special_programs: boolean;
  show_final_cta: boolean;
};

function Group({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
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

export function HomepageForm({ home }: { home: Homepage }) {
  return (
    <ActionForm action={saveHomepage} className="grid gap-8">
      {(state) => (
        <>
          <Group title="Portada" description="Lo primero que ve quien entra al sitio. Cada frase va en su propia línea y las tres últimas palabras salen en naranja.">
            <TextInput name="hero_title" label="Título" state={state} defaultValue={home.hero_title} maxLength={120} />
            <TextArea name="hero_subtitle" label="Texto de apoyo" state={state} defaultValue={home.hero_subtitle} rows={2} maxLength={300} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput name="hero_cta_label" label="Texto del botón" state={state} defaultValue={home.hero_cta_label} maxLength={40} />
              <TextInput name="hero_cta_url" label="El botón lleva a" state={state} defaultValue={home.hero_cta_url} hint="Ej. /cursos" spellCheck={false} />
            </div>
          </Group>
          <Group title="Beneficios">
            <TextInput name="benefits_title" label="Título de la sección" state={state} defaultValue={home.benefits_title} />
            <TextArea name="benefits_body" label="Texto" state={state} defaultValue={home.benefits_body} rows={2} />
          </Group>
          <Group title="Secciones visibles" description="Apaga las que no quieras mostrar en el inicio.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle name="show_announcement_bar" label="Barra de anuncios" defaultChecked={home.show_announcement_bar} />
              <Toggle name="show_featured_courses" label="Cursos destacados" defaultChecked={home.show_featured_courses} />
              <Toggle name="show_benefits" label="Beneficios" defaultChecked={home.show_benefits} />
              <Toggle name="show_how_it_works" label="Cómo funciona" defaultChecked={home.show_how_it_works} />
              <Toggle name="show_teachers" label="Maestros" defaultChecked={home.show_teachers} />
              <Toggle name="show_special_programs" label="Programas especiales" defaultChecked={home.show_special_programs} />
              <Toggle name="show_final_cta" label="Llamado final" defaultChecked={home.show_final_cta} />
            </div>
          </Group>
          <Group title="Google y redes" description="Cómo aparece el sitio en buscadores y al compartir el enlace.">
            <TextInput name="meta_title" label="Título" state={state} defaultValue={home.meta_title} maxLength={70} hint="Hasta 70 caracteres." />
            <TextArea name="meta_description" label="Descripción" state={state} defaultValue={home.meta_description} rows={2} maxLength={170} hint="Entre 30 y 170 caracteres." />
          </Group>
          <div className="sticky bottom-0 -mx-4 flex justify-end border-t border-line bg-ink/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
            <Submit>Guardar y publicar</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export type Announcement = {
  id: string;
  title: string;
  body: string;
  link_label: string | null;
  link_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  status: string;
};

const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-CA", { timeZone: "America/Bogota" }) : "");

export function AnnouncementForm({ item, onDone }: { item?: Announcement; onDone?: () => void }) {
  return (
    <ActionForm action={saveAnnouncement} onDone={onDone} resetOnSuccess={!item} className="grid gap-4 rounded-2xl border border-line-strong bg-surface p-5">
      {(state) => (
        <>
          {item && <input type="hidden" name="id" value={item.id} />}
          <TextInput name="title" label="Título" state={state} defaultValue={item?.title} placeholder="Inscripciones abiertas" />
          <TextArea name="body" label="Mensaje" state={state} defaultValue={item?.body} rows={2} maxLength={280} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput name="link_label" label="Texto del botón (opcional)" state={state} defaultValue={item?.link_label ?? ""} placeholder="Ver cursos" />
            <TextInput name="link_url" label="Enlace del botón" state={state} defaultValue={item?.link_url ?? ""} placeholder="/cursos" spellCheck={false} />
            <TextInput name="starts_at" label="Mostrar desde" type="date" state={state} defaultValue={day(item?.starts_at ?? null)} />
            <TextInput name="ends_at" label="Mostrar hasta" type="date" state={state} defaultValue={day(item?.ends_at ?? null)} />
          </div>
          <Toggle name="active" label="Activo" defaultChecked={(item?.status ?? "active") === "active"} />
          <div className="flex gap-2">
            <Submit>{item ? "Guardar anuncio" : "Crear anuncio"}</Submit>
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

export function NewAnnouncement() {
  const [open, setOpen] = useState(false);
  return open ? (
    <AnnouncementForm onDone={() => setOpen(false)} />
  ) : (
    <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost btn-sm justify-self-start">
      <Plus size={16} aria-hidden="true" /> Nuevo anuncio
    </button>
  );
}

export function AnnouncementActions({ item }: { item: Announcement }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <div className="mt-4"><AnnouncementForm item={item} onDone={() => setEditing(false)} /></div>;
  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-paper">
        <Pencil size={14} aria-hidden="true" /> Editar
      </button>
      <ActionForm action={deleteAnnouncement}>
        {() => (
          <>
            <input type="hidden" name="id" value={item.id} />
            <ConfirmSubmit question={`¿Borrar el anuncio “${item.title}”?`}>
              <Trash2 size={14} aria-hidden="true" /> Borrar
            </ConfirmSubmit>
          </>
        )}
      </ActionForm>
    </div>
  );
}

export type Settings = {
  default_currency: string;
  support_email: string | null;
  default_commission_rate: number;
  custom_class_commission_rate: number;
  payout_threshold: number;
  modality_recorded_enabled: boolean;
  modality_private_enabled: boolean;
  modality_group_enabled: boolean;
};

export function SettingsForm({ settings }: { settings: Settings }) {
  return (
    <ActionForm action={saveSettings} className="grid gap-8">
      {(state) => (
        <>
          <Group title="General">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select name="default_currency" label="Moneda principal" state={state} defaultValue={settings.default_currency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} hint="La que se usa en métricas y en cursos nuevos." />
              <TextInput name="support_email" label="Correo de soporte" type="email" state={state} defaultValue={settings.support_email ?? ""} placeholder="hola@adnmusic.co" />
            </div>
          </Group>
          <Group
            title="Modalidades de clase"
            description="Apaga una modalidad para quitarla de toda la web: no sale en ningún curso ni en los filtros. Los precios de cada curso se guardan, así que al volver a encenderla todo reaparece."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Toggle name="modality_recorded_enabled" label="Cursos pregrabados" description="Clases grabadas que el estudiante ve a su ritmo." defaultChecked={settings.modality_recorded_enabled} />
              <Toggle name="modality_private_enabled" label="Clases 1 a 1" description="Clases en vivo, un maestro y un estudiante." defaultChecked={settings.modality_private_enabled} />
              <Toggle name="modality_group_enabled" label="Clases grupales en vivo" description="Clases en vivo con varios estudiantes." defaultChecked={settings.modality_group_enabled} />
            </div>
          </Group>
          <Group title="Comisiones" description="Qué parte de cada venta se queda la academia. El resto es para el maestro.">
            <div className="grid gap-4 sm:grid-cols-3">
              <TextInput name="default_commission_rate" label="Cursos de maestros (%)" type="number" min={0} max={100} step="0.5" state={state} defaultValue={String(settings.default_commission_rate)} hint="Lo que se queda la academia de cada venta. Puedes cambiarlo por curso." />
              <TextInput name="custom_class_commission_rate" label="Clases 1 a 1 (%)" type="number" min={0} max={100} step="0.5" state={state} defaultValue={String(settings.custom_class_commission_rate)} />
              <TextInput name="payout_threshold" label="Pago mínimo a maestros" type="number" min={0} state={state} defaultValue={String(settings.payout_threshold)} hint="En la moneda principal." />
            </div>
          </Group>
          <div className="flex justify-end">
            <Submit>Guardar ajustes</Submit>
          </div>
        </>
      )}
    </ActionForm>
  );
}

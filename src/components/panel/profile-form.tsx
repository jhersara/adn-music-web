"use client";

import { useActionState, useId } from "react";
import { useResultToast } from "@/components/toast";
import { updateMyProfile } from "@/lib/panel-actions";
import type { Profile } from "@/lib/panel";

const field = "h-11 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm focus:border-paper focus:outline-none";

function Field({ label, name, defaultValue, type = "text", autoComplete, hint }: { label: string; name: string; defaultValue?: string | null; type?: string; autoComplete?: string; hint?: string }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input id={id} name={name} type={type} defaultValue={defaultValue ?? ""} autoComplete={autoComplete} className={field} aria-describedby={hint ? `${id}-h` : undefined} />
      {hint && <p id={`${id}-h`} className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function ProfileForm({ profile, email, teacher = false }: { profile: Profile; email: string; teacher?: boolean }) {
  const [state, action, pending] = useActionState(updateMyProfile, null);
  useResultToast(state?.at, state?.ok, state?.message);
  const reminderId = useId();
  const bioId = useId();

  return (
    <form action={action} className="grid max-w-2xl gap-8">
      <fieldset className="grid gap-4">
        <legend className="mb-2 text-xs font-bold tracking-[0.12em] text-muted uppercase">Tus datos</legend>
        <Field label="Nombre completo" name="name" defaultValue={profile.name} autoComplete="name" />
        <div className="grid gap-1.5">
          <span className="text-sm font-semibold">Correo</span>
          <p className="flex h-11 items-center rounded-xl border border-line px-3.5 text-sm text-muted">{email}</p>
        </div>
        <Field label="Teléfono / WhatsApp" name="phone" type="tel" defaultValue={profile.phone} autoComplete="tel" hint="Con indicativo si no es de Colombia. Lo usamos para recordatorios y para contactarte sobre tus clases." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ciudad" name="city" defaultValue={profile.city} autoComplete="address-level2" />
          <Field label="País" name="country" defaultValue={profile.country} autoComplete="country-name" />
        </div>
        {teacher && (
          <>
            <Field label="Dirección" name="address" defaultValue={profile.address} autoComplete="street-address" hint="La pide la academia para tus pagos y recibos." />
            <Field label="Especialidad" name="specialty" defaultValue={profile.specialty} hint="Por ejemplo: Piano y armonía, Canto, Batería." />
            <div className="grid gap-1.5">
              <label htmlFor={bioId} className="text-sm font-semibold">Sobre ti</label>
              <textarea id={bioId} name="bio" rows={5} maxLength={2000} defaultValue={profile.bio ?? ""} className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-3 text-sm focus:border-paper focus:outline-none" />
              <p className="text-xs text-muted">Tu experiencia y cómo enseñas. Se muestra a los estudiantes.</p>
            </div>
          </>
        )}
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-xs font-bold tracking-[0.12em] text-muted uppercase">Recordatorios de clase</legend>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="notification_email" defaultChecked={profile.notification_email ?? true} className="size-4 accent-[var(--color-brand)]" />
          Recibir recordatorios y avisos por correo
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="notification_whatsapp" defaultChecked={profile.notification_whatsapp ?? false} className="size-4 accent-[var(--color-brand)]" />
          Recibir recordatorios por WhatsApp
        </label>
        <div className="grid gap-1.5 sm:max-w-xs">
          <label htmlFor={reminderId} className="text-sm font-semibold">Avisarme antes de cada clase</label>
          <select id={reminderId} name="reminder_minutes" defaultValue={String(profile.reminder_minutes ?? 60)} className={field}>
            <option value="15">15 minutos antes</option>
            <option value="30">30 minutos antes</option>
            <option value="60">1 hora antes</option>
            <option value="120">2 horas antes</option>
            <option value="1440">1 día antes</option>
          </select>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <button className="btn btn-primary" disabled={pending} aria-busy={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
      </div>
    </form>
  );
}

-- Ocultar un maestro de la web pública sin desactivar su cuenta.
-- is_active = false también le cierra el acceso a su panel; esta marca solo lo saca de lo que ven los visitantes.
-- Nadie puede cambiarla desde el sitio: "authenticated" no tiene permiso de UPDATE sobre esta columna.
alter table public.profiles add column if not exists hidden_from_site boolean not null default false;

comment on column public.profiles.hidden_from_site is
  'Maestro oculto de la web pública (portada, /maestros, sitemap). Su cuenta y su panel siguen funcionando.';

alter policy profiles_public_active_teachers on public.profiles
  using (role = 'teacher' and is_active and not hidden_from_site);

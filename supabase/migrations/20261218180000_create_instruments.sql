-- Instrumentos del catálogo (círculos de /cursos), gestionados desde el panel: Cursos → Instrumentos.
-- Los cursos se asocian por courses.instrument = slug o, si no lo tienen, por courses.category = category.
create table public.instruments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 40),
  name text not null check (char_length(btrim(name)) between 2 and 40),
  photo_url text check (photo_url is null or char_length(photo_url) <= 600),
  category text check (category is null or category = any (array['voice','vocal_technique','sheet_music','piano','guitar','theory','other'])),
  sort_order integer not null default 0 check (sort_order between 0 and 9999),
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.instruments is 'Instrumentos del catálogo (círculos de /cursos). Los cursos se asocian por courses.instrument = slug o, si no lo tienen, por courses.category = category.';

alter table public.instruments enable row level security;

grant select on public.instruments to anon, authenticated;
grant insert, update, delete on public.instruments to authenticated;

create policy instruments_public_visible on public.instruments
  for select to anon, authenticated using (visible);

create policy instruments_admin_all on public.instruments
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

insert into public.instruments (slug, name, photo_url, category, sort_order) values
  ('canto', 'Canto', 'https://images.unsplash.com/photo-1565145368739-29e5a81be478?auto=format&fit=crop&w=1600&q=80', 'voice', 10),
  ('tecnica-vocal', 'Técnica vocal', 'https://images.unsplash.com/photo-1453738773917-9c3eff1db985?auto=format&fit=crop&w=1600&q=80', 'vocal_technique', 20),
  ('piano', 'Piano', 'https://images.unsplash.com/photo-1552422535-c45813c61732?auto=format&fit=crop&w=1600&q=80', 'piano', 30),
  ('guitarra', 'Guitarra', 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=1600&q=80', 'guitar', 40),
  ('partituras', 'Partituras', 'https://images.unsplash.com/photo-1507838153414-b4b713384a76?auto=format&fit=crop&w=1600&q=80', 'sheet_music', 50),
  ('teoria', 'Teoría musical', 'https://images.unsplash.com/photo-1591025810539-a321000cda85?auto=format&fit=crop&w=1600&q=80', 'theory', 60);

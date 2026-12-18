-- Modalidades de cada curso: pregrabado, clases 1 a 1 y clases grupales en vivo.
-- Cada curso decide cuáles ofrece y con qué precio. El administrador puede apagar
-- una modalidad en toda la web desde Ajustes. Todo es aditivo: no borra datos.

-- 1) Interruptores generales (en la fila única de ajustes).
alter table public.app_settings
  add column if not exists modality_recorded_enabled boolean not null default true,
  add column if not exists modality_private_enabled boolean not null default true,
  add column if not exists modality_group_enabled boolean not null default true;

-- Lectura pública solo de esos tres interruptores (la tabla de ajustes sigue siendo solo para administradores).
create or replace function public.enabled_modalities()
returns table ("recorded" boolean, "private" boolean, "group" boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(s.modality_recorded_enabled, true), coalesce(s.modality_private_enabled, true), coalesce(s.modality_group_enabled, true)
  from (select 1) x
  left join public.app_settings s on s.key = 'main';
$$;
revoke all on function public.enabled_modalities() from public;
grant execute on function public.enabled_modalities() to anon, authenticated;

-- 2) Oferta y precio por curso.
alter table public.courses
  add column if not exists offers_recorded boolean not null default false,
  add column if not exists price_recorded numeric(10, 2),
  add column if not exists note_recorded varchar(60),
  add column if not exists offers_private boolean not null default false,
  add column if not exists price_private numeric(10, 2),
  add column if not exists note_private varchar(60),
  add column if not exists offers_group boolean not null default false,
  add column if not exists price_group numeric(10, 2),
  add column if not exists note_group varchar(60),
  add column if not exists is_demo boolean not null default false;

alter table public.courses
  add constraint ck_courses_price_recorded check (price_recorded is null or price_recorded between 0 and 99999999.99),
  add constraint ck_courses_price_private check (price_private is null or price_private between 0 and 99999999.99),
  add constraint ck_courses_price_group check (price_group is null or price_group between 0 and 99999999.99),
  add constraint ck_courses_offer_recorded_price check (not offers_recorded or price_recorded is not null),
  add constraint ck_courses_offer_private_price check (not offers_private or price_private is not null),
  add constraint ck_courses_offer_group_price check (not offers_group or price_group is not null);

-- Mantiene "price" (el precio "desde") y "mode" de acuerdo con la oferta, para todo lo que ya los usa
-- (pagos, panel del maestro, inscripción gratis). Si alguien cambia solo price/mode (el formulario del
-- maestro), la oferta se deduce de ellos.
create or replace function private.sync_course_offerings()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  offers_changed boolean := true;
  legacy_changed boolean := false;
  has_offer boolean := new.offers_recorded or new.offers_private or new.offers_group;
begin
  if tg_op = 'UPDATE' then
    offers_changed := (new.offers_recorded, new.price_recorded, new.offers_private, new.price_private, new.offers_group, new.price_group)
      is distinct from (old.offers_recorded, old.price_recorded, old.offers_private, old.price_private, old.offers_group, old.price_group);
    legacy_changed := (new.price, new.mode) is distinct from (old.price, old.mode);
  end if;
  if not has_offer or (legacy_changed and not offers_changed) then
    new.offers_recorded := new.mode in ('recorded', 'hybrid');
    new.offers_group := new.mode in ('live', 'hybrid');
    new.offers_private := false;
    new.price_recorded := case when new.offers_recorded then new.price end;
    new.price_group := case when new.offers_group then new.price end;
    new.price_private := null;
  else
    new.price := least(
      case when new.offers_recorded then new.price_recorded end,
      case when new.offers_private then new.price_private end,
      case when new.offers_group then new.price_group end
    );
    new.mode := case
      when new.offers_recorded and (new.offers_private or new.offers_group) then 'hybrid'
      when new.offers_recorded then 'recorded'
      else 'live'
    end;
  end if;
  if new.compare_at_price is not null and new.compare_at_price <= new.price then
    new.compare_at_price := null;
  end if;
  return new;
end;
$$;

drop trigger if exists courses_sync_offerings on public.courses;
create trigger courses_sync_offerings
  before insert or update on public.courses
  for each row execute function private.sync_course_offerings();

-- Rellena la oferta de los cursos que ya existen a partir de su modo y precio.
update public.courses set offers_recorded = false, offers_private = false, offers_group = false where true;

-- 3) Con qué modalidad se inscribió cada estudiante.
alter table public.enrollments
  add column if not exists modality text;
alter table public.enrollments
  add constraint ck_enrollments_modality check (modality is null or modality in ('recorded', 'private', 'group'));

-- Inscripción gratis a una modalidad concreta (solo si esa modalidad está activa y vale 0).
create or replace function public.enroll_free_modality(p_course_id uuid, p_modality text)
returns public.enrollments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course public.courses%rowtype;
  v_rec boolean;
  v_pri boolean;
  v_grp boolean;
  v_price numeric;
  v_enrollment public.enrollments%rowtype;
begin
  if p_modality not in ('recorded', 'private', 'group') then
    raise exception 'Modalidad no válida.' using errcode = '22023';
  end if;
  select c.* into v_course from public.courses c where c.id = p_course_id and c.status = 'active';
  if not found then
    raise exception 'Curso no encontrado.' using errcode = 'P0002';
  end if;
  select m."recorded", m."private", m."group" into v_rec, v_pri, v_grp from public.enabled_modalities() m;
  v_price := case p_modality
    when 'recorded' then case when v_course.offers_recorded and v_rec then v_course.price_recorded end
    when 'private' then case when v_course.offers_private and v_pri then v_course.price_private end
    when 'group' then case when v_course.offers_group and v_grp then v_course.price_group end
  end;
  if v_price is null then
    raise exception 'Esta modalidad no está disponible para este curso.' using errcode = '22023';
  end if;
  if v_price > 0 then
    raise exception 'Esta modalidad requiere completar el pago antes de inscribirse.' using errcode = '22023';
  end if;
  v_enrollment := public.enroll_in_free_course(p_course_id);
  update public.enrollments e set modality = p_modality where e.id = v_enrollment.id returning * into v_enrollment;
  return v_enrollment;
end;
$$;
revoke all on function public.enroll_free_modality(uuid, text) from public;
grant execute on function public.enroll_free_modality(uuid, text) to authenticated;
revoke execute on function public.enroll_free_modality(uuid, text) from anon;

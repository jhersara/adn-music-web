-- Tarjetas de modalidades: precio normal (sale tachado cuando la modalidad es gratis), beneficios
-- de cada tarjeta y cuál se recomienda. Cupones de descuento por modalidad. Todo aditivo.

alter table public.courses
  add column if not exists list_price_recorded numeric(10, 2),
  add column if not exists list_price_private numeric(10, 2),
  add column if not exists list_price_group numeric(10, 2),
  add column if not exists points_recorded varchar(600),
  add column if not exists points_private varchar(600),
  add column if not exists points_group varchar(600),
  add column if not exists recommended_modality text;

alter table public.courses
  add constraint ck_courses_list_price_recorded check (list_price_recorded is null or list_price_recorded between 0 and 99999999.99),
  add constraint ck_courses_list_price_private check (list_price_private is null or list_price_private between 0 and 99999999.99),
  add constraint ck_courses_list_price_group check (list_price_group is null or list_price_group between 0 and 99999999.99),
  add constraint ck_courses_recommended_modality check (recommended_modality is null or recommended_modality in ('recorded', 'private', 'group'));

-- El "precio anterior" que ya tenía un curso pasa a ser el precio normal de su modalidad más barata.
update public.courses c set
  list_price_recorded = case when c.offers_recorded and c.compare_at_price > c.price_recorded and c.price_recorded = c.price then c.compare_at_price else c.list_price_recorded end,
  list_price_private = case when c.offers_private and c.compare_at_price > c.price_private and c.price_private = c.price then c.compare_at_price else c.list_price_private end,
  list_price_group = case when c.offers_group and c.compare_at_price > c.price_group and c.price_group = c.price then c.compare_at_price else c.list_price_group end
where c.compare_at_price is not null;

-- Precio de una modalidad si el curso la ofrece y está encendida en Ajustes; null si no.
create or replace function private.modality_price(p_course public.courses, p_modality text)
returns numeric
language sql
stable
set search_path = ''
as $$
  select case p_modality
    when 'recorded' then case when p_course.offers_recorded and m."recorded" then p_course.price_recorded end
    when 'private' then case when p_course.offers_private and m."private" then p_course.price_private end
    when 'group' then case when p_course.offers_group and m."group" then p_course.price_group end
  end
  from public.enabled_modalities() m;
$$;

-- Valida un cupón para un curso y un valor (mismas reglas que el pago en línea). Devuelve el código y el descuento.
create or replace function private.coupon_discount(p_course public.courses, p_original numeric, p_code text, p_user uuid)
returns table (discount_id uuid, code text, amount numeric)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  d public.discount_codes%rowtype;
  v_amount numeric;
begin
  select * into d from public.discount_codes x where x.code = v_code and x.status = 'active';
  if not found then raise exception 'El cupón no existe o está inactivo.' using errcode = '22023'; end if;
  if d.valid_from is not null and d.valid_from > now() then raise exception 'El cupón todavía no está vigente.' using errcode = '22023'; end if;
  if d.valid_until is not null and d.valid_until < now() then raise exception 'El cupón ya caducó.' using errcode = '22023'; end if;
  if upper(d.currency) <> upper(p_course.currency) then raise exception 'Este cupón no aplica a la moneda del curso.' using errcode = '22023'; end if;
  if cardinality(coalesce(d.course_ids, array[]::uuid[])) > 0 and not (p_course.id = any(d.course_ids)) then
    raise exception 'El cupón no aplica a este curso.' using errcode = '22023';
  end if;
  if d.max_uses is not null and d.current_uses >= d.max_uses then raise exception 'El cupón ya alcanzó su límite de usos.' using errcode = '22023'; end if;
  if d.max_uses_per_user is not null and p_user is not null and (
    select count(*) from public.coupon_redemptions r
    where r.discount_code_id = d.id and r.user_id = p_user and r.status in ('reserved', 'redeemed')
  ) >= d.max_uses_per_user then
    raise exception 'Ya usaste este cupón el máximo de veces.' using errcode = '22023';
  end if;
  v_amount := case when d.type = 'percentage' then round(p_original * d.value / 100, 2) else round(least(p_original, d.value), 2) end;
  return query select d.id, d.code::text, least(p_original, v_amount);
end;
$$;

-- Cotiza un cupón en una modalidad del curso (no lo gasta). Solo con sesión iniciada.
create or replace function public.quote_coupon(p_course_id uuid, p_modality text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_course public.courses%rowtype;
  v_price numeric;
  r record;
begin
  if v_user is null then raise exception 'Inicia sesión para usar un cupón.' using errcode = '28000'; end if;
  select * into v_course from public.courses c where c.id = p_course_id and c.status = 'active';
  if not found then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
  v_price := private.modality_price(v_course, p_modality);
  if v_price is null then raise exception 'Esta modalidad no está disponible para este curso.' using errcode = '22023'; end if;
  if v_price <= 0 then raise exception 'Esta modalidad ya es gratis.' using errcode = '22023'; end if;
  select * into r from private.coupon_discount(v_course, v_price, p_code, v_user);
  return jsonb_build_object('code', r.code, 'original', v_price, 'discount', r.amount, 'final', greatest(0, v_price - r.amount), 'currency', v_course.currency);
end;
$$;
revoke all on function public.quote_coupon(uuid, text, text) from public, anon;
grant execute on function public.quote_coupon(uuid, text, text) to authenticated;

-- Inscripción gratis en una modalidad: si vale 0, o si un cupón la deja en 0 (el cupón queda gastado).
drop function if exists public.enroll_free_modality(uuid, text);
create or replace function public.enroll_free_modality(p_course_id uuid, p_modality text, p_code text default null)
returns public.enrollments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_course public.courses%rowtype;
  v_price numeric;
  v_enrollment public.enrollments%rowtype;
  v_email text;
  v_discount_id uuid;
  v_code text;
  v_amount numeric := 0;
begin
  if v_user is null then raise exception 'Debes iniciar sesión para inscribirte.' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = v_user and p.role = 'student' and p.is_active) then
    raise exception 'Solo una cuenta de estudiante activa puede inscribirse.' using errcode = '42501';
  end if;
  if p_modality not in ('recorded', 'private', 'group') then raise exception 'Modalidad no válida.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text || ':' || p_course_id::text));
  select * into v_course from public.courses c where c.id = p_course_id and c.status = 'active' for share;
  if not found then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
  v_price := private.modality_price(v_course, p_modality);
  if v_price is null then raise exception 'Esta modalidad no está disponible para este curso.' using errcode = '22023'; end if;

  if v_price > 0 then
    if coalesce(btrim(p_code), '') = '' then
      raise exception 'Esta modalidad requiere completar el pago antes de inscribirse.' using errcode = '22023';
    end if;
    select x.discount_id, x.code, x.amount into v_discount_id, v_code, v_amount from private.coupon_discount(v_course, v_price, p_code, v_user) x;
    if v_price - v_amount > 0 then
      raise exception 'Con este cupón aún queda un valor por pagar.' using errcode = '22023';
    end if;
  end if;

  select * into v_enrollment from public.enrollments e where e.student_id = v_user and e.course_id = p_course_id for update;
  if found and v_enrollment.status <> 'cancelled' then
    raise exception 'Ya tienes una inscripción en este curso.' using errcode = '23505';
  end if;
  if found then
    update public.lesson_progress lp set status = 'not_started', progress_percent = 0, last_viewed_at = null, completed_at = null, updated_at = now()
    where lp.enrollment_id = v_enrollment.id;
    update public.enrollments e set status = 'active', progress_percent = 0, completed_at = null, modality = p_modality,
      last_activity_at = now(), enrolled_at = now(), updated_at = now()
    where e.id = v_enrollment.id returning * into v_enrollment;
  else
    insert into public.enrollments (student_id, course_id, status, modality, last_activity_at)
    values (v_user, p_course_id, 'active', p_modality, now()) returning * into v_enrollment;
  end if;

  if v_discount_id is not null then
    update public.discount_codes set current_uses = current_uses + 1 where id = v_discount_id;
    insert into public.coupon_redemptions (code, status, original_amount, discount_amount, final_amount, user_id, discount_code_id)
    values (v_code, 'redeemed', v_price, v_amount, 0, v_user, v_discount_id);
  end if;

  select u.email into v_email from auth.users u where u.id = v_user;
  if v_email is not null then
    insert into public.email_notifications (event_key, type, user_id, recipient_email, subject, payload)
    values ('free_enrollment:' || v_enrollment.id::text, 'free_enrollment', v_user, v_email,
      'Inscripción confirmada: ' || v_course.title,
      jsonb_build_object('enrollmentId', v_enrollment.id, 'courseId', v_course.id, 'courseTitle', v_course.title))
    on conflict (event_key) do nothing;
  end if;
  return v_enrollment;
end;
$$;
revoke all on function public.enroll_free_modality(uuid, text, text) from public, anon;
grant execute on function public.enroll_free_modality(uuid, text, text) to authenticated;

-- El precio tachado del catálogo (compare_at_price) sale del precio normal de la modalidad más barata.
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
    offers_changed := (new.offers_recorded, new.price_recorded, new.list_price_recorded, new.offers_private, new.price_private, new.list_price_private,
                       new.offers_group, new.price_group, new.list_price_group)
      is distinct from (old.offers_recorded, old.price_recorded, old.list_price_recorded, old.offers_private, old.price_private, old.list_price_private,
                        old.offers_group, old.price_group, old.list_price_group);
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
    new.compare_at_price := coalesce(
      case when new.offers_recorded and new.price_recorded = new.price and new.list_price_recorded > new.price then new.list_price_recorded end,
      case when new.offers_group and new.price_group = new.price and new.list_price_group > new.price then new.list_price_group end,
      case when new.offers_private and new.price_private = new.price and new.list_price_private > new.price then new.list_price_private end
    );
  end if;
  if new.compare_at_price is not null and new.compare_at_price <= new.price then
    new.compare_at_price := null;
  end if;
  return new;
end;
$$;

-- El maestro también elige modalidades, precios, precio normal y beneficios (si el formulario los envía).
create or replace function public.save_teacher_course(p_course_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_course public.courses%rowtype;
  v_title text := btrim(coalesce(p_payload->>'title', ''));
  v_short text := nullif(btrim(coalesce(p_payload->>'short_description', '')), '');
  v_description text := btrim(coalesce(p_payload->>'description', ''));
  v_price numeric;
  v_category text := coalesce(p_payload->>'category', 'other');
  v_level text := coalesce(p_payload->>'level', 'all');
  v_mode text := coalesce(p_payload->>'mode', 'recorded');
  v_instrument text := nullif(btrim(coalesce(p_payload->>'instrument', '')), '');
  v_duration text := nullif(btrim(coalesce(p_payload->>'duration', '')), '');
  v_image text := nullif(btrim(coalesce(p_payload->>'image_url', '')), '');
  v_has_offers boolean := p_payload ? 'offers_recorded';
  v_currency text;
  v_slug text;
  o jsonb := p_payload;
begin
  if not exists (select 1 from public.profiles p where p.id = v_user_id and p.role = 'teacher' and p.is_active) then
    raise exception 'Solo un maestro activo puede crear cursos.' using errcode = '42501';
  end if;
  if char_length(v_title) < 3 or char_length(v_title) > 160 then
    raise exception 'El título debe tener entre 3 y 160 caracteres.' using errcode = '22023';
  end if;
  if char_length(v_description) < 10 or char_length(v_description) > 10000 then
    raise exception 'Describe el curso con al menos 10 caracteres.' using errcode = '22023';
  end if;
  if v_short is not null and char_length(v_short) > 240 then
    raise exception 'El resumen admite máximo 240 caracteres.' using errcode = '22023';
  end if;
  if v_has_offers then
    if not (coalesce((o->>'offers_recorded')::boolean, false) or coalesce((o->>'offers_private')::boolean, false) or coalesce((o->>'offers_group')::boolean, false)) then
      raise exception 'Elige al menos una modalidad.' using errcode = '22023';
    end if;
    v_price := 0;
  else
    begin
      v_price := round((p_payload->>'price')::numeric, 2);
    exception when others then
      raise exception 'Escribe un precio válido.' using errcode = '22023';
    end;
    if v_price is null or v_price < 0 or v_price > 99999999.99 then
      raise exception 'Escribe un precio válido.' using errcode = '22023';
    end if;
  end if;
  if v_image is not null and position('/storage/v1/object/public/course-media/teacher-courses/' || v_user_id::text || '/' in v_image) = 0 then
    raise exception 'La portada no es válida.' using errcode = '22023';
  end if;
  if v_mode not in ('live', 'recorded', 'hybrid') then v_mode := 'recorded'; end if;
  v_currency := 'COP';

  if p_course_id is null then
    v_slug := left(trim(both '-' from regexp_replace(lower(translate(v_title, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^a-z0-9]+', '-', 'g')), 60)
      || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
    insert into public.courses (
      title, slug, short_description, description, price, currency, category, level, mode, instrument, duration,
      image_url, status, teacher_id, ownership, featured, sort_order
    ) values (
      v_title, v_slug, v_short, v_description, v_price, v_currency, v_category, v_level, v_mode, v_instrument, v_duration,
      v_image, 'draft', v_user_id, 'teacher', false, 0
    ) returning * into v_course;
  else
    select * into v_course from public.courses c where c.id = p_course_id for update;
    if not found or v_course.teacher_id is distinct from v_user_id or v_course.ownership <> 'teacher' then
      raise exception 'Este curso no es tuyo.' using errcode = '42501';
    end if;
    if v_course.status not in ('draft', 'changes_requested') then
      raise exception 'Solo puedes cambiar los datos mientras el curso está en borrador o con cambios pedidos.' using errcode = '55000';
    end if;
    update public.courses set
      title = v_title, short_description = v_short, description = v_description,
      price = case when v_has_offers then v_course.price else v_price end,
      mode = case when v_has_offers then v_course.mode else v_mode end,
      currency = v_currency, category = v_category, level = v_level,
      instrument = v_instrument, duration = v_duration, image_url = v_image
    where id = p_course_id;
  end if;

  if v_has_offers then
    update public.courses set
      offers_recorded = coalesce((o->>'offers_recorded')::boolean, false),
      price_recorded = nullif(o->>'price_recorded', '')::numeric,
      list_price_recorded = nullif(o->>'list_price_recorded', '')::numeric,
      note_recorded = nullif(btrim(coalesce(o->>'note_recorded', '')), ''),
      points_recorded = nullif(btrim(coalesce(o->>'points_recorded', '')), ''),
      offers_private = coalesce((o->>'offers_private')::boolean, false),
      price_private = nullif(o->>'price_private', '')::numeric,
      list_price_private = nullif(o->>'list_price_private', '')::numeric,
      note_private = nullif(btrim(coalesce(o->>'note_private', '')), ''),
      points_private = nullif(btrim(coalesce(o->>'points_private', '')), ''),
      offers_group = coalesce((o->>'offers_group')::boolean, false),
      price_group = nullif(o->>'price_group', '')::numeric,
      list_price_group = nullif(o->>'list_price_group', '')::numeric,
      note_group = nullif(btrim(coalesce(o->>'note_group', '')), ''),
      points_group = nullif(btrim(coalesce(o->>'points_group', '')), ''),
      recommended_modality = nullif(o->>'recommended_modality', '')
    where id = v_course.id;
  end if;
  return v_course.id;
end;
$function$;

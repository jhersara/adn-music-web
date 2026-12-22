-- Suscripción mensual (Wompi).
-- Reglas aprobadas: mismo día cada mes; aviso 3 días antes; si falla, reintentos a los días 3 y 5 y luego pausa;
-- cancelar cuando quiera con acceso hasta el final del mes pagado; los grupos se cobran solo cuando abren.
-- Todo es aditivo. Nada cobra mientras la integración de Wompi esté apagada.

-- ───────────────────────── Datos ─────────────────────────

alter table public.courses
  add column group_min_students integer not null default 3 constraint ck_courses_group_min check (group_min_students between 1 and 100),
  add column group_started_on date;
comment on column public.courses.group_min_students is 'Estudiantes necesarios para abrir el grupo.';
comment on column public.courses.group_started_on is 'Día en que abrió el grupo. Vacío: los cupos se apartan sin cobrar.';
update public.courses set group_min_students = 5 where duration = '4 semestres' and not is_demo;

alter table public.enrollments drop constraint ck_enrollments_status_1;
alter table public.enrollments add constraint ck_enrollments_status_1
  check (status in ('active', 'completed', 'paused', 'cancelled'));

create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null constraint fk_payment_methods_user_id references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('CARD', 'NEQUI')),
  label text not null check (char_length(label) <= 80),
  environment text not null check (environment in ('test', 'prod')),
  provider_source_id bigint not null,
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default now(),
  unique (environment, provider_source_id)
);
create index idx_payment_methods_user on public.payment_methods(user_id);
comment on table public.payment_methods is 'Medios de pago guardados EN WOMPI. Aquí solo está su número de referencia: nunca datos de la tarjeta.';

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null constraint fk_subscriptions_student_id references public.profiles(id) on delete restrict,
  course_id uuid not null constraint fk_subscriptions_course_id references public.courses(id) on delete restrict,
  modality text not null check (modality in ('private', 'group')),
  -- waiting: cupo apartado, grupo sin abrir · pending: falta el primer pago · past_due: pago vencido, aún con acceso
  status text not null check (status in ('waiting', 'pending', 'active', 'past_due', 'paused', 'cancelled')),
  amount numeric(10,2) not null check (amount > 0),
  currency text not null default 'COP',
  first_discount numeric(10,2) not null default 0 check (first_discount >= 0 and first_discount < amount),
  coupon_redemption_id uuid references public.coupon_redemptions(id) on delete set null,
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  billing_day integer check (billing_day between 1 and 31),
  period_start date,
  due_on date,
  next_charge_on date,
  failed_attempts integer not null default 0,
  cancel_at_period_end boolean not null default false,
  last_notice_for date,
  last_notice_at timestamptz,
  consent_at timestamptz not null,
  consent_text text not null,
  started_at timestamptz,
  paused_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index uq_subscriptions_open on public.subscriptions(student_id, course_id) where status <> 'cancelled';
create index idx_subscriptions_course on public.subscriptions(course_id);
create index idx_subscriptions_due on public.subscriptions(due_on) where status <> 'cancelled';
create index idx_subscriptions_method on public.subscriptions(payment_method_id);
create index idx_subscriptions_redemption on public.subscriptions(coupon_redemption_id);
create trigger trg_subscriptions_set_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.invoices
  add column subscription_id uuid constraint fk_invoices_subscription_id references public.subscriptions(id) on delete set null,
  add column modality text constraint ck_invoices_modality check (modality in ('recorded', 'private', 'group')),
  add column channel text constraint ck_invoices_channel check (channel in ('checkout', 'saved', 'auto')),
  add column period_start date,
  add column period_end date;
create index idx_invoices_subscription on public.invoices(subscription_id);
-- Candado contra cobros dobles: una suscripción solo puede tener un cobro en curso.
create unique index uq_invoices_subscription_pending on public.invoices(subscription_id) where status = 'pending';

alter table public.payment_methods enable row level security;
alter table public.subscriptions enable row level security;
revoke all on public.payment_methods, public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
grant select (id, user_id, kind, label, status, created_at) on public.payment_methods to authenticated;
grant all on public.payment_methods, public.subscriptions to service_role;
create policy subscriptions_read_own_or_admin on public.subscriptions for select to authenticated
  using (student_id = (select auth.uid()) or (select private.is_admin()));
create policy payment_methods_read_own_or_admin on public.payment_methods for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

alter table public.email_notifications drop constraint if exists ck_email_notifications_type_1;
do $$
declare v_name text;
begin
  for v_name in select conname from pg_constraint
    where conrelid = 'public.email_notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%free_enrollment%'
  loop execute format('alter table public.email_notifications drop constraint %I', v_name); end loop;
end $$;
alter table public.email_notifications add constraint ck_email_notifications_type_1
  check (type in ('free_enrollment', 'coupon_applied', 'payment_success', 'subscription_notice'));

-- ───────────────────────── Ayudas ─────────────────────────

create function private.today_co() returns date language sql stable set search_path to '' as
$$ select (now() at time zone 'America/Bogota')::date $$;

-- Mismo día del mes siguiente; si ese mes es más corto, su último día.
create function private.next_billing_date(p_from date, p_day integer) returns date language sql immutable set search_path to '' as $$
  select f.d + (least(p_day, extract(day from (f.d + interval '1 month' - interval '1 day'))::integer) - 1)
  from (select (date_trunc('month', p_from::timestamp) + interval '1 month')::date as d) f
$$;

create function private.cop(p_amount numeric) returns text language sql immutable set search_path to '' as
$$ select '$' || replace(to_char(p_amount, 'FM999,999,999,990'), ',', '.') $$;

create function private.fecha_es(p_date date) returns text language sql immutable set search_path to '' as $$
  select extract(day from p_date)::text || ' de ' || (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto',
    'septiembre','octubre','noviembre','diciembre'])[extract(month from p_date)::integer]
$$;

-- Aviso en el panel y por correo. Los avisos de cobro son obligatorios: salen aunque se desactiven los demás correos.
create function private.subscription_notice(p_sub public.subscriptions, p_key text, p_title text, p_text text)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v_title text;
begin
  select c.title into v_title from public.courses c where c.id = p_sub.course_id;
  insert into public.email_notifications (event_key, type, user_id, recipient_email, subject, payload, status)
  select 'subscription:' || p_sub.id || ':' || p_key, 'subscription_notice', p_sub.student_id, u.email, left(p_title || ' · ' || v_title, 200),
    jsonb_build_object('data', jsonb_build_object('courseTitle', v_title,
      'text', p_text || ' Puedes verlo en https://adnmusicacademy.com/panel/suscripcion')), 'pending'
  from auth.users u where u.id = p_sub.student_id and u.email is not null
  on conflict (event_key) do nothing;
  perform private.notify(p_sub.student_id, 'subscription', p_title, p_text, '/panel/suscripcion');
end $$;

create function private.release_subscription_coupon(p_redemption uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare v_code uuid;
begin
  update public.coupon_redemptions set status = 'released' where id = p_redemption and status = 'reserved' returning discount_code_id into v_code;
  if found then update public.discount_codes set current_uses = greatest(0, current_uses - 1) where id = v_code; end if;
end $$;

-- Termina una suscripción. No borra progreso ni pagos.
create function private.end_subscription(p_id uuid, p_enrollment_status text) returns void
language plpgsql security definer set search_path to '' as $$
declare s public.subscriptions%rowtype;
begin
  update public.subscriptions set status = 'cancelled', ended_at = now(), next_charge_on = null
  where id = p_id and status <> 'cancelled' returning * into s;
  if not found then return; end if;
  if s.started_at is null then perform private.release_subscription_coupon(s.coupon_redemption_id); end if;
  update public.enrollments set status = p_enrollment_status
  where student_id = s.student_id and course_id = s.course_id and status in ('active', 'paused') and s.started_at is not null;
end $$;

-- Si la academia cancela o termina la inscripción, los cobros se detienen solos.
create function private.stop_subscription_with_enrollment() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if tg_op = 'DELETE' then
    update public.subscriptions set status = 'cancelled', ended_at = now(), next_charge_on = null
    where student_id = old.student_id and course_id = old.course_id and status in ('active', 'past_due', 'paused');
    return old;
  end if;
  if new.status = 'cancelled' then
    update public.subscriptions set status = 'cancelled', ended_at = now(), next_charge_on = null
    where student_id = new.student_id and course_id = new.course_id and status in ('active', 'past_due', 'paused');
  elsif new.status = 'completed' then
    update public.subscriptions set cancel_at_period_end = true, next_charge_on = null
    where student_id = new.student_id and course_id = new.course_id and status in ('active', 'past_due');
  end if;
  return new;
end $$;
create trigger trg_enrollments_stop_subscription after update of status on public.enrollments
  for each row when (old.status is distinct from new.status and new.status in ('cancelled', 'completed'))
  execute function private.stop_subscription_with_enrollment();
create trigger trg_enrollments_stop_subscription_delete after delete on public.enrollments
  for each row execute function private.stop_subscription_with_enrollment();

create function private.require_service() returns void language plpgsql stable set search_path to '' as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Acceso de servicio requerido.' using errcode = '42501'; end if;
end $$;

-- ───────────────────────── Contratar ─────────────────────────

create function public.start_subscription(
  p_user_id uuid, p_course_id uuid, p_modality text, p_code text, p_payment_method_id uuid, p_consent_text text
) returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  c public.courses%rowtype;
  s public.subscriptions%rowtype;
  v_price numeric;
  v_enrollment text;
  v_discount record;
  v_amount_off numeric := 0;
  v_redemption uuid;
  v_status text;
begin
  perform private.require_service();
  if not exists (select 1 from public.profiles p where p.id = p_user_id and p.role = 'student' and p.is_active) then
    raise exception 'Solo una cuenta de estudiante activa puede inscribirse.' using errcode = '42501';
  end if;
  if p_modality is null or p_modality not in ('private', 'group') then raise exception 'Modalidad no válida.' using errcode = '22023'; end if;
  if coalesce(btrim(p_consent_text), '') = '' then raise exception 'Falta aceptar el cobro mensual.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext(p_user_id::text || ':' || p_course_id::text));

  select * into c from public.courses x where x.id = p_course_id and x.status = 'active' for share;
  if not found then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
  if not c.enrollment_open then raise exception 'Las inscripciones de este curso abren pronto.' using errcode = '22023'; end if;
  v_price := private.modality_price(c, p_modality);
  if v_price is null then raise exception 'Esta modalidad no está disponible para este curso.' using errcode = '22023'; end if;
  if v_price <= 0 then raise exception 'Esta modalidad es gratis.' using errcode = '22023'; end if;
  if upper(c.currency) <> 'COP' then raise exception 'La suscripción solo está disponible en pesos colombianos.' using errcode = '22023'; end if;
  if p_payment_method_id is not null and not exists (
    select 1 from public.payment_methods m where m.id = p_payment_method_id and m.user_id = p_user_id and m.status = 'active'
  ) then raise exception 'El medio de pago no es válido.' using errcode = '22023'; end if;

  select * into s from public.subscriptions x
  where x.student_id = p_user_id and x.course_id = p_course_id and x.status <> 'cancelled' for update;
  if found and s.status in ('active', 'past_due', 'paused') then
    raise exception 'Ya tienes una suscripción a este curso. Revísala en Mi suscripción.' using errcode = '22023';
  end if;
  if found and exists (select 1 from public.invoices i where i.subscription_id = s.id and i.status = 'pending') then
    raise exception 'Estamos confirmando un pago de este curso. Espera un momento.' using errcode = '55000';
  end if;
  select e.status into v_enrollment from public.enrollments e where e.student_id = p_user_id and e.course_id = p_course_id;
  if v_enrollment in ('active', 'completed') then raise exception 'Ya tienes una inscripción en este curso.' using errcode = '22023'; end if;

  if s.id is not null then perform private.release_subscription_coupon(s.coupon_redemption_id); end if;
  if coalesce(btrim(p_code), '') <> '' then
    -- Bloquea el cupón para que dos personas no usen el último cupo a la vez.
    perform 1 from public.discount_codes d where d.code = upper(btrim(p_code)) for update;
    select * into v_discount from private.coupon_discount(c, v_price, p_code, p_user_id);
    v_amount_off := v_discount.amount;
    if v_amount_off >= v_price then raise exception 'Este cupón cubre todo el valor: usa el botón de inscripción gratis.' using errcode = '22023'; end if;
    update public.discount_codes set current_uses = current_uses + 1 where id = v_discount.discount_id;
    insert into public.coupon_redemptions (code, status, original_amount, discount_amount, final_amount, user_id, discount_code_id)
    values (v_discount.code, 'reserved', v_price, v_amount_off, v_price - v_amount_off, p_user_id, v_discount.discount_id)
    returning id into v_redemption;
  end if;

  v_status := case when p_modality = 'group' and c.group_started_on is null then 'waiting' else 'pending' end;
  if s.id is null then
    insert into public.subscriptions (student_id, course_id, modality, status, amount, first_discount, coupon_redemption_id,
      payment_method_id, due_on, consent_at, consent_text)
    values (p_user_id, p_course_id, p_modality, v_status, v_price, v_amount_off, v_redemption,
      p_payment_method_id, case when v_status = 'pending' then private.today_co() end, now(), left(p_consent_text, 1000))
    returning * into s;
  else
    update public.subscriptions set modality = p_modality, status = v_status, amount = v_price, first_discount = v_amount_off,
      coupon_redemption_id = v_redemption, payment_method_id = p_payment_method_id, next_charge_on = null, failed_attempts = 0,
      due_on = case when v_status = 'pending' then private.today_co() end, consent_at = now(), consent_text = left(p_consent_text, 1000)
    where id = s.id returning * into s;
  end if;
  if s.status = 'waiting' then
    perform private.subscription_notice(s, 'waiting:' || extract(epoch from now())::bigint, 'Cupo apartado',
      'Apartaste tu cupo en el grupo. Todavía no te cobramos: te avisamos cuando el grupo abra.');
  end if;
  return jsonb_build_object('id', s.id, 'status', s.status);
end $$;

-- ───────────────────────── Cobros ─────────────────────────

-- Crea el recibo de un cobro. Quien llama ya bloqueó la suscripción.
create function private.new_subscription_invoice(s public.subscriptions, p_channel text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare
  c public.courses%rowtype;
  i public.invoices%rowtype;
  m public.payment_methods%rowtype;
  v_off numeric := case when s.started_at is null then s.first_discount else 0 end;
begin
  select * into c from public.courses x where x.id = s.course_id;
  select * into m from public.payment_methods x where x.id = s.payment_method_id and x.status = 'active';
  if p_channel <> 'checkout' and m.id is null then raise exception 'No hay un medio de pago guardado.' using errcode = '22023'; end if;
  insert into public.invoices (amount, currency, purchase_type, subtotal_amount, discount_amount, academy_commission_rate,
    academy_commission_amount, teacher_net_amount, status, payment_provider, payment_reference, user_id, course_id, teacher_id,
    subscription_id, modality, channel)
  values (s.amount - v_off, s.currency, 'course', s.amount, v_off, 0, 0, 0, 'pending', 'wompi',
    'adn-sub-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS') || '-' || replace(gen_random_uuid()::text, '-', ''),
    s.student_id, s.course_id, c.teacher_id, s.id, s.modality, p_channel)
  returning * into i;
  if v_off > 0 then update public.coupon_redemptions set invoice_id = i.id where id = s.coupon_redemption_id; end if;
  return (select jsonb_build_object('invoiceId', i.id, 'reference', i.payment_reference, 'amount', i.amount, 'currency', i.currency,
    'subscriptionId', s.id, 'kind', m.kind, 'sourceId', m.provider_source_id, 'environment', m.environment,
    'email', u.email, 'name', p.name, 'courseTitle', c.title)
    from auth.users u join public.profiles p on p.id = u.id where u.id = s.student_id);
end $$;

-- Pago pedido por el estudiante: primer mes, «Pagar ahora» o volver de una pausa.
create function public.create_subscription_invoice(p_user_id uuid, p_subscription_id uuid, p_channel text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s public.subscriptions%rowtype;
begin
  perform private.require_service();
  if p_channel not in ('checkout', 'saved') then raise exception 'Forma de pago no válida.' using errcode = '22023'; end if;
  select * into s from public.subscriptions x where x.id = p_subscription_id and x.student_id = p_user_id for update;
  if not found then raise exception 'No encontramos esa suscripción.' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.courses c where c.id = s.course_id and c.status = 'active') then
    raise exception 'Este curso no está disponible ahora.' using errcode = '22023';
  end if;
  if s.cancel_at_period_end or not (s.status in ('pending', 'past_due', 'paused') or (s.status = 'active' and s.due_on <= private.today_co() + 3)) then
    raise exception 'No tienes un pago pendiente en esta suscripción.' using errcode = '22023';
  end if;
  if exists (select 1 from public.invoices i where i.subscription_id = s.id and i.status = 'pending') then
    raise exception 'Estamos confirmando un pago de este curso. Espera un momento.' using errcode = '55000';
  end if;
  return private.new_subscription_invoice(s, p_channel);
end $$;

-- Cobros automáticos que tocan hoy. Cada uno queda con su recibo antes de llamar a Wompi.
create function public.claim_due_subscription_charges(p_limit integer default 20) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare
  s public.subscriptions%rowtype;
  v_list jsonb := '[]'::jsonb;
begin
  perform private.require_service();
  if not exists (select 1 from public.integration_credentials i where i.provider = 'wompi' and i.is_enabled) then return v_list; end if;
  for s in
    select x.* from public.subscriptions x
    join public.payment_methods m on m.id = x.payment_method_id and m.status = 'active'
    join public.courses c on c.id = x.course_id and c.status = 'active'
    join public.profiles p on p.id = x.student_id and p.is_active
    where x.status in ('pending', 'active', 'past_due') and not x.cancel_at_period_end
      and x.next_charge_on <= private.today_co()
      -- Nunca se renueva sin haber avisado al menos un día antes.
      and (x.status <> 'active' or (x.last_notice_for = x.due_on and x.last_notice_at < now() - interval '20 hours'))
      and not exists (select 1 from public.invoices i where i.subscription_id = x.id and i.status = 'pending')
    order by x.next_charge_on, x.id
    for update of x skip locked limit least(50, greatest(1, coalesce(p_limit, 20)))
  loop
    v_list := v_list || private.new_subscription_invoice(s, 'auto');
  end loop;
  return v_list;
end $$;

-- Cierra un intento que Wompi confirma que nunca existió (por ejemplo, un enlace de pago que nadie usó).
create function public.release_subscription_invoice(p_invoice_id uuid) returns boolean
language plpgsql security definer set search_path to '' as $$
begin
  perform private.require_service();
  update public.coupon_redemptions set invoice_id = null where invoice_id = p_invoice_id and status = 'reserved';
  update public.invoices set status = 'failed' where id = p_invoice_id and subscription_id is not null and status = 'pending';
  return found;
end $$;

create function private.apply_subscription_payment(i public.invoices) returns void
language plpgsql security definer set search_path to '' as $$
declare
  s public.subscriptions%rowtype;
  o public.subscriptions%rowtype;
  v_today date := private.today_co();
  v_start date;
  v_day integer;
  v_end date;
begin
  select * into s from public.subscriptions x where x.id = i.subscription_id for update;
  if s.status = 'cancelled' then
    -- Pagó un enlace viejo: el dinero cuenta para su suscripción vigente, si tiene otra.
    select * into o from public.subscriptions x where x.student_id = s.student_id and x.course_id = s.course_id and x.status <> 'cancelled' for update;
    if found then s := o; end if;
  end if;
  -- El mes nuevo empieza donde terminó el anterior; tras una pausa larga, empieza hoy.
  if s.status in ('active', 'past_due') and s.due_on >= v_today - 10 then v_start := s.due_on; v_day := s.billing_day;
  else v_start := v_today; v_day := extract(day from v_today)::integer; end if;
  v_end := private.next_billing_date(v_start, v_day);

  update public.subscriptions set status = 'active', modality = i.modality, amount = i.subtotal_amount, first_discount = 0,
    billing_day = v_day, period_start = v_start, due_on = v_end, failed_attempts = 0,
    -- Si ya había cancelado, usa el mes que pagó y no se renueva.
    cancel_at_period_end = s.cancel_at_period_end or s.status = 'cancelled',
    next_charge_on = case when s.payment_method_id is not null and not s.cancel_at_period_end and s.status <> 'cancelled' then v_end end,
    started_at = coalesce(started_at, now()), paused_at = null, ended_at = null
  where id = s.id returning * into s;
  update public.invoices set period_start = v_start, period_end = v_end, subscription_id = s.id where id = i.id;

  insert into public.enrollments (student_id, course_id, status, modality, enrolled_at, last_activity_at)
  values (s.student_id, s.course_id, 'active', s.modality, now(), now())
  on conflict (student_id, course_id) do update set modality = excluded.modality, last_activity_at = now(),
    status = case when public.enrollments.status = 'completed' then 'completed' else 'active' end;
  perform private.notify(s.student_id, 'subscription', 'Pago recibido',
    'Recibimos ' || private.cop(i.amount) || '. Tu mes va hasta el ' || private.fecha_es(v_end) || '.', '/panel/suscripcion');
end $$;

create function private.apply_subscription_failure(i public.invoices) returns void
language plpgsql security definer set search_path to '' as $$
declare
  s public.subscriptions%rowtype;
  v_today date := private.today_co();
begin
  update public.coupon_redemptions set invoice_id = null where invoice_id = i.id and status = 'reserved';
  if i.channel is distinct from 'auto' then return; end if;
  select * into s from public.subscriptions x where x.id = i.subscription_id for update;
  if s.status not in ('pending', 'active', 'past_due') then return; end if;
  update public.subscriptions set failed_attempts = failed_attempts + 1 where id = s.id returning * into s;

  if s.failed_attempts < 3 and not s.cancel_at_period_end then
    -- Día 0, día 3 y día 5.
    update public.subscriptions set status = case when s.status = 'pending' then 'pending' else 'past_due' end,
      next_charge_on = v_today + case when s.failed_attempts = 1 then 3 else 2 end
    where id = s.id returning * into s;
    perform private.subscription_notice(s, 'failed:' || i.id, 'No pudimos cobrar tu mensualidad',
      'El pago de ' || private.cop(i.amount) || ' no pasó. Lo intentamos otra vez el ' || private.fecha_es(s.next_charge_on) ||
      '. También puedes pagar ahora o cambiar tu medio de pago.');
  elsif s.status = 'pending' then
    perform private.end_subscription(s.id, 'cancelled');
    perform private.subscription_notice(s, 'failed:' || i.id, 'Liberamos tu cupo',
      'No pudimos cobrar el primer mes después de 3 intentos, así que liberamos el cupo. Puedes inscribirte otra vez cuando quieras.');
  else
    perform private.pause_subscription(s.id);
  end if;
end $$;

create function private.pause_subscription(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare s public.subscriptions%rowtype;
begin
  update public.subscriptions set status = 'paused', paused_at = now(), next_charge_on = null where id = p_id returning * into s;
  update public.enrollments set status = 'paused' where student_id = s.student_id and course_id = s.course_id and status = 'active';
  perform private.subscription_notice(s, 'paused:' || s.due_on, 'Tu acceso está en pausa',
    'No recibimos la mensualidad de ' || private.cop(s.amount) || '. No borramos nada: cuando pagues, sigues donde ibas.');
end $$;

create function private.apply_subscription_refund(i public.invoices) returns void
language plpgsql security definer set search_path to '' as $$
begin
  -- Solo cuando se devuelve el último mes pagado.
  if exists (select 1 from public.invoices x where x.subscription_id = i.subscription_id and x.status = 'paid' and x.period_start > i.period_start) then return; end if;
  perform private.end_subscription(i.subscription_id, 'cancelled');
end $$;

-- ───────────────────────── Medio de pago ─────────────────────────

create function public.save_subscription_method(p_user_id uuid, p_kind text, p_source_id bigint, p_label text, p_environment text) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_id uuid;
begin
  perform private.require_service();
  insert into public.payment_methods (user_id, kind, label, environment, provider_source_id)
  values (p_user_id, p_kind, left(p_label, 80), p_environment, p_source_id) returning id into v_id;
  return v_id;
end $$;

-- p_method_id vacío: desde ahora paga a mano cada mes.
create function public.set_subscription_method(p_user_id uuid, p_subscription_id uuid, p_method_id uuid, p_consent_text text) returns void
language plpgsql security definer set search_path to '' as $$
declare s public.subscriptions%rowtype;
begin
  perform private.require_service();
  select * into s from public.subscriptions x where x.id = p_subscription_id and x.student_id = p_user_id and x.status <> 'cancelled' for update;
  if not found then raise exception 'No encontramos esa suscripción.' using errcode = 'P0002'; end if;
  if p_method_id is not null and not exists (
    select 1 from public.payment_methods m where m.id = p_method_id and m.user_id = p_user_id and m.status = 'active'
  ) then raise exception 'El medio de pago no es válido.' using errcode = '22023'; end if;
  update public.subscriptions set payment_method_id = p_method_id,
    consent_at = case when p_method_id is null then consent_at else now() end,
    consent_text = case when p_method_id is null then consent_text else left(p_consent_text, 1000) end,
    next_charge_on = case when p_method_id is not null and not cancel_at_period_end and status in ('pending', 'active', 'past_due')
      then greatest(due_on, private.today_co()) end
  where id = s.id;
  update public.payment_methods m set status = 'removed'
  where m.id = s.payment_method_id and m.id is distinct from p_method_id
    and not exists (select 1 from public.subscriptions x where x.payment_method_id = m.id and x.status <> 'cancelled');
end $$;

-- ───────────────────────── Acciones del estudiante ─────────────────────────

create function public.cancel_subscription(p_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s public.subscriptions%rowtype;
begin
  select * into s from public.subscriptions x where x.id = p_id and x.student_id = auth.uid() and x.status <> 'cancelled' for update;
  if not found then raise exception 'No encontramos esa suscripción.' using errcode = 'P0002'; end if;
  if s.status = 'active' then
    update public.subscriptions set cancel_at_period_end = true, next_charge_on = null where id = s.id;
    perform private.subscription_notice(s, 'cancel:' || s.due_on, 'Cancelaste tu suscripción',
      'No te cobramos más. Conservas el acceso hasta el ' || private.fecha_es(s.due_on) || '.');
    return jsonb_build_object('until', s.due_on);
  end if;
  if exists (select 1 from public.invoices i where i.subscription_id = s.id and i.status = 'pending' and i.channel <> 'checkout') then
    raise exception 'Estamos confirmando un pago. Intenta cancelar de nuevo en unos minutos.' using errcode = '55000';
  end if;
  perform private.end_subscription(s.id, 'cancelled');
  return jsonb_build_object('until', null);
end $$;

create function public.resume_subscription(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $$
begin
  update public.subscriptions s set cancel_at_period_end = false, next_charge_on = case when payment_method_id is not null then due_on end
  where s.id = p_id and s.student_id = auth.uid() and s.status = 'active' and s.cancel_at_period_end and s.due_on > private.today_co()
    and exists (select 1 from public.enrollments e where e.student_id = s.student_id and e.course_id = s.course_id and e.status = 'active');
  if not found then raise exception 'Esta suscripción ya no se puede reanudar.' using errcode = '22023'; end if;
end $$;

-- ───────────────────────── Grupos (administración) ─────────────────────────

create function public.set_course_group_open(p_course_id uuid, p_open boolean) returns integer
language plpgsql security definer set search_path to '' as $$
declare
  c public.courses%rowtype;
  s public.subscriptions%rowtype;
  v_count integer;
begin
  if not private.is_admin() then raise exception 'Se requiere una cuenta administradora activa.' using errcode = '42501'; end if;
  select * into c from public.courses x where x.id = p_course_id for update;
  if not found then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
  if not p_open then
    update public.courses set group_started_on = null where id = c.id;
    return 0;
  end if;
  if c.group_started_on is not null then raise exception 'Este grupo ya está abierto.' using errcode = '22023'; end if;
  select count(*) into v_count from public.subscriptions x where x.course_id = c.id and x.status = 'waiting';
  if v_count < c.group_min_students then
    raise exception 'Faltan estudiantes: hay % y el mínimo es %.', v_count, c.group_min_students using errcode = '22023';
  end if;
  update public.courses set group_started_on = private.today_co() where id = c.id;
  for s in update public.subscriptions x set status = 'pending', due_on = private.today_co() + 1,
      next_charge_on = case when x.payment_method_id is not null then private.today_co() + 1 end
    where x.course_id = c.id and x.status = 'waiting' returning x.*
  loop
    perform private.subscription_notice(s, 'group:' || s.due_on, 'Tu grupo abre',
      case when s.payment_method_id is not null
        then 'Ya se completó el grupo. Mañana, ' || private.fecha_es(s.due_on) || ', cobramos tu primer mes: ' || private.cop(s.amount - s.first_discount) || '.'
        else 'Ya se completó el grupo. Paga tu primer mes (' || private.cop(s.amount - s.first_discount) || ') antes del ' || private.fecha_es(s.due_on + 5) || ' para conservar el cupo.' end);
  end loop;
  return v_count;
end $$;

-- ───────────────────────── Tarea de cada hora ─────────────────────────

create function private.run_subscription_cycle() returns jsonb
language plpgsql security definer set search_path to '' as $$
declare
  s public.subscriptions%rowtype;
  v_today date := private.today_co();
  v_notices integer := 0; v_ended integer := 0; v_due integer := 0; v_paused integer := 0;
begin
  -- 1. Fin de las canceladas.
  for s in select * from public.subscriptions x where x.cancel_at_period_end and x.status in ('active', 'past_due') and x.due_on <= v_today for update skip locked loop
    perform private.end_subscription(s.id, 'cancelled');
    v_ended := v_ended + 1;
  end loop;
  -- 2. Aviso 3 días antes de cada renovación.
  for s in select x.* from public.subscriptions x join public.courses c on c.id = x.course_id and c.status = 'active'
    where x.status = 'active' and not x.cancel_at_period_end and x.due_on <= v_today + 3 and x.last_notice_for is distinct from x.due_on for update of x skip locked loop
    update public.subscriptions set last_notice_for = due_on, last_notice_at = now() where id = s.id;
    perform private.subscription_notice(s, 'renewal:' || s.due_on, 'Tu próxima mensualidad',
      case when s.payment_method_id is not null
        then 'El ' || private.fecha_es(greatest(s.due_on, v_today + 1)) || ' cobramos ' || private.cop(s.amount) || ' a tu medio de pago guardado. Si no quieres seguir, puedes cancelar antes.'
        else 'Tu mes termina el ' || private.fecha_es(s.due_on) || '. Paga ' || private.cop(s.amount) || ' para continuar.' end);
    v_notices := v_notices + 1;
  end loop;
  -- 3. Quien paga a mano: vencida el día del cobro y en pausa después del día 5.
  for s in select x.* from public.subscriptions x join public.courses c on c.id = x.course_id and c.status = 'active'
    where x.status = 'active' and not x.cancel_at_period_end and x.payment_method_id is null and x.due_on <= v_today
      and x.last_notice_for = x.due_on for update of x skip locked loop
    update public.subscriptions set status = 'past_due' where id = s.id;
    perform private.subscription_notice(s, 'due:' || s.due_on, 'Tu mensualidad venció',
      'Paga ' || private.cop(s.amount) || ' antes del ' || private.fecha_es(s.due_on + 6) || ' para no perder el acceso.');
    v_due := v_due + 1;
  end loop;
  for s in select x.* from public.subscriptions x join public.courses c on c.id = x.course_id and c.status = 'active'
    where x.status = 'past_due' and x.payment_method_id is null and x.due_on + 5 < v_today
      and not exists (select 1 from public.invoices i where i.subscription_id = x.id and i.status = 'pending') for update of x skip locked loop
    perform private.pause_subscription(s.id);
    v_paused := v_paused + 1;
  end loop;
  -- 4. Primer pago que nunca llegó: se libera el cupo.
  for s in select * from public.subscriptions x where x.status = 'pending' and x.next_charge_on is null and x.due_on + 5 < v_today
      and not exists (select 1 from public.invoices i where i.subscription_id = x.id and i.status = 'pending') for update skip locked loop
    perform private.end_subscription(s.id, 'cancelled');
    v_ended := v_ended + 1;
  end loop;
  -- 5. Cobros de hoy y pagos por confirmar: los hace la función segura que habla con Wompi.
  if exists (select 1 from public.integration_credentials i where i.provider = 'wompi' and i.is_enabled) and (
    exists (select 1 from public.subscriptions x where x.next_charge_on <= v_today and x.status in ('pending', 'active', 'past_due'))
    or exists (select 1 from public.invoices i where i.subscription_id is not null and i.status = 'pending')
  ) then perform private.invoke_subscriptions_charge(); end if;
  return jsonb_build_object('notices', v_notices, 'ended', v_ended, 'due', v_due, 'paused', v_paused);
end $$;

-- Misma firma interna que ya usa el despachador de avisos.
create function private.invoke_subscriptions_charge() returns bigint
language plpgsql security definer set search_path to '' as $$
declare
  v_signing_key text;
  v_api_key text;
  v_timestamp text := floor(extract(epoch from clock_timestamp()))::bigint::text;
  v_body jsonb := jsonb_build_object('task', 'subscriptions-charge');
  v_hash text;
  v_request bigint;
begin
  select decrypted_secret into v_signing_key from vault.decrypted_secrets where name = 'adn_notifications_cron_signing_key';
  select decrypted_secret into v_api_key from vault.decrypted_secrets where name = 'adn_notifications_cron_apikey';
  if v_signing_key is null or v_api_key is null then raise exception 'La firma interna del cron no está configurada.'; end if;
  v_hash := encode(extensions.digest(convert_to(v_body::text, 'UTF8'), 'sha256'), 'hex');
  select net.http_post(
    url := 'https://qudiuffkkwtgbvykgfmz.supabase.co/functions/v1/subscriptions',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', v_api_key, 'x-cron-timestamp', v_timestamp, 'x-cron-body-sha256', v_hash,
      'x-cron-signature', encode(extensions.hmac(convert_to(v_timestamp || '.' || v_hash, 'UTF8'), convert_to(v_signing_key, 'UTF8'), 'sha256'), 'hex')),
    body := v_body, timeout_milliseconds := 60000) into v_request;
  return v_request;
end $$;

-- ───────────────────────── Funciones que ya existían ─────────────────────────
-- Se cambian solo las líneas indicadas; si alguna no aparece, la migración se detiene.

create function pg_temp.patch(p_fn regproc, p_pairs text[]) returns void language plpgsql as $$
declare v_def text := replace(pg_get_functiondef(p_fn), E'\r', ''); i integer;
begin
  for i in 1 .. array_length(p_pairs, 1) loop
    if (length(v_def) - length(replace(v_def, p_pairs[i][1], ''))) <> length(p_pairs[i][1]) then
      raise exception 'No se encontró una sola vez en %: %', p_fn, p_pairs[i][1];
    end if;
    v_def := replace(v_def, p_pairs[i][1], p_pairs[i][2]);
  end loop;
  execute v_def;
end $$;

select pg_temp.patch('public.process_payment_webhook'::regproc, array[
  array[$a$      ELSIF v_invoice.purchase_type = 'course' AND v_invoice.course_id IS NOT NULL THEN
        INSERT INTO public.enrollments (student_id, course_id, status, enrolled_at, last_activity_at)
        VALUES (v_invoice.user_id, v_invoice.course_id, 'active', now(), now())
        ON CONFLICT (student_id, course_id) DO UPDATE SET
          status = 'active', enrolled_at = now(), last_activity_at = now();$a$,
  $b$      ELSIF v_invoice.subscription_id IS NOT NULL THEN
        PERFORM private.apply_subscription_payment(v_invoice);
      ELSIF v_invoice.purchase_type = 'course' AND v_invoice.course_id IS NOT NULL THEN
        INSERT INTO public.enrollments (student_id, course_id, status, modality, enrolled_at, last_activity_at)
        VALUES (v_invoice.user_id, v_invoice.course_id, 'active', v_invoice.modality, now(), now())
        ON CONFLICT (student_id, course_id) DO UPDATE SET
          status = 'active', modality = coalesce(EXCLUDED.modality, public.enrollments.modality), enrolled_at = now(), last_activity_at = now();$b$],
  array[$a$    WHERE id = v_invoice.id;
    SELECT * INTO v_redemption FROM public.coupon_redemptions$a$,
  $b$    WHERE id = v_invoice.id;
    IF v_invoice.subscription_id IS NOT NULL THEN PERFORM private.apply_subscription_failure(v_invoice); END IF;
    SELECT * INTO v_redemption FROM public.coupon_redemptions$b$],
  array[$a$    UPDATE public.invoices SET status = 'refunded', provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id)
    WHERE id = v_invoice.id;$a$,
  $b$    UPDATE public.invoices SET status = 'refunded', provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id)
    WHERE id = v_invoice.id;
    IF v_invoice.subscription_id IS NOT NULL THEN PERFORM private.apply_subscription_refund(v_invoice); END IF;$b$]
]);

-- El pago único queda solo para los cursos pregrabados, con SU precio (antes cobraba el más bajo del curso).
select pg_temp.patch('public.prepare_course_checkout'::regproc, array[
  array[$a$  IF v_course.price <= 0 THEN$a$,
  $b$  IF NOT v_course.offers_recorded AND (v_course.offers_private OR v_course.offers_group) THEN
    RAISE EXCEPTION 'Este curso se paga con suscripción mensual.' USING ERRCODE = '22023';
  END IF;
  IF v_course.offers_recorded AND v_course.price_recorded IS NOT NULL THEN v_course.price := v_course.price_recorded; END IF;
  IF v_course.price <= 0 THEN$b$],
  array[$a$    status, payment_provider, payment_reference, user_id, course_id, teacher_id
  ) VALUES ($a$, $b$    status, payment_provider, payment_reference, user_id, course_id, teacher_id, modality
  ) VALUES ($b$],
  array[$a$v_claim, v_user_id, v_course.id, v_course.teacher_id
  ) RETURNING$a$, $b$v_claim, v_user_id, v_course.id, v_course.teacher_id, CASE WHEN v_course.offers_recorded THEN 'recorded' END
  ) RETURNING$b$],
  array[$a$AND purchase_type = 'course' AND status = 'pending'$a$, $b$AND purchase_type = 'course' AND status = 'pending' AND subscription_id IS NULL$b$]
]);

-- En las clases en vivo termina el curso el maestro: completar las lecciones publicadas no debe cerrar una suscripción paga.
select pg_temp.patch('public.save_lesson_progress'::regproc, array[
  array[$a$      status = CASE WHEN v_progress_percent >= 100 THEN 'completed'$a$,
        $b$      status = CASE WHEN e.modality IN ('private', 'group') THEN e.status
                    WHEN v_progress_percent >= 100 THEN 'completed'$b$],
  array[$a$      completed_at = CASE WHEN v_progress_percent >= 100 THEN COALESCE(e.completed_at, v_now)$a$,
        $b$      completed_at = CASE WHEN e.modality IN ('private', 'group') THEN e.completed_at
                          WHEN v_progress_percent >= 100 THEN COALESCE(e.completed_at, v_now)$b$],
  array[$a$  IF v_progress_percent >= 100 THEN
    INSERT INTO public.certificates$a$, $b$  IF v_progress_percent >= 100 AND coalesce(v_enrollment.modality, '') NOT IN ('private', 'group') THEN
    INSERT INTO public.certificates$b$]
]);

select pg_temp.patch('public.claim_due_email_notifications'::regproc, array[
  array[$a$    AND (NOT profile.is_active OR NOT profile.notification_email
$a$, $b$    AND (NOT profile.is_active OR (NOT profile.notification_email AND notification.type <> 'subscription_notice')
$b$],
  array[$a$ON profile.id = notification.user_id AND profile.is_active AND profile.notification_email
$a$, $b$ON profile.id = notification.user_id AND profile.is_active AND (profile.notification_email OR notification.type = 'subscription_notice')
$b$]
]);

-- Llave privada de Wompi (cobros guardados).
select pg_temp.patch('private.integration_provider_fields'::regproc, array[
  array[$a$ARRAY['publicKey', 'integritySecret', 'eventsSecret', 'apiBaseUrl']$a$, $b$ARRAY['publicKey', 'privateKey', 'integritySecret', 'eventsSecret', 'apiBaseUrl']$b$]
]);

-- ───────────────────────── Permisos y horario ─────────────────────────

revoke all on function
  private.today_co(), private.next_billing_date(date, integer), private.cop(numeric), private.fecha_es(date),
  private.subscription_notice(public.subscriptions, text, text, text), private.release_subscription_coupon(uuid),
  private.end_subscription(uuid, text), private.stop_subscription_with_enrollment(), private.require_service(),
  private.new_subscription_invoice(public.subscriptions, text), private.apply_subscription_payment(public.invoices),
  private.apply_subscription_failure(public.invoices), private.pause_subscription(uuid), private.apply_subscription_refund(public.invoices),
  private.run_subscription_cycle(), private.invoke_subscriptions_charge()
from public, anon, authenticated;
revoke all on function
  public.start_subscription(uuid, uuid, text, text, uuid, text), public.create_subscription_invoice(uuid, uuid, text),
  public.claim_due_subscription_charges(integer), public.release_subscription_invoice(uuid),
  public.save_subscription_method(uuid, text, bigint, text, text), public.set_subscription_method(uuid, uuid, uuid, text)
from public, anon, authenticated;
grant execute on function
  public.start_subscription(uuid, uuid, text, text, uuid, text), public.create_subscription_invoice(uuid, uuid, text),
  public.claim_due_subscription_charges(integer), public.release_subscription_invoice(uuid),
  public.save_subscription_method(uuid, text, bigint, text, text), public.set_subscription_method(uuid, uuid, uuid, text)
to service_role;
revoke all on function public.cancel_subscription(uuid), public.resume_subscription(uuid), public.set_course_group_open(uuid, boolean) from public, anon;
grant execute on function public.cancel_subscription(uuid), public.resume_subscription(uuid), public.set_course_group_open(uuid, boolean) to authenticated;

-- Cada hora entre las 8:07 a. m. y las 6:07 p. m. de Colombia.
select cron.schedule('adn-music-subscriptions', '7 13-23 * * *', 'SELECT private.run_subscription_cycle();');

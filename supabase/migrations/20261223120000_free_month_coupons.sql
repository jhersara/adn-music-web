-- Cupones del 100 % en clases 1 a 1 y grupales: cubren solo el primer mes, igual que los demás cupones.
-- Antes creaban una inscripción sin suscripción, es decir, un acceso sin fecha de fin.
-- Ahora crean la suscripción con el primer mes gratis: aviso 3 días antes, y si no se paga, pausa.
-- Los cursos pregrabados (pago único) siguen igual: el cupón del 100 % da acceso permanente.

alter table public.subscriptions drop constraint subscriptions_check;
alter table public.subscriptions add constraint subscriptions_check check (first_discount >= 0 and first_discount <= amount);

-- Activa el mes gratis. No hay cobro ni recibo: el siguiente mes ya va a precio completo.
create function private.activate_free_month(p_id uuid) returns public.enrollments
language plpgsql security definer set search_path to '' as $$
declare
  s public.subscriptions%rowtype;
  e public.enrollments%rowtype;
  v_today date := private.today_co();
  v_day integer := extract(day from private.today_co())::integer;
  v_end date := private.next_billing_date(private.today_co(), extract(day from private.today_co())::integer);
begin
  update public.subscriptions x set status = 'active', billing_day = v_day, period_start = v_today, due_on = v_end,
    next_charge_on = case when x.payment_method_id is not null then v_end end,
    first_discount = 0, failed_attempts = 0, started_at = now(), paused_at = null, ended_at = null
  where x.id = p_id and x.started_at is null and x.status in ('waiting', 'pending') and x.first_discount >= x.amount
  returning * into s;
  if not found then raise exception 'Esta suscripción no tiene un primer mes gratis.' using errcode = '22023'; end if;
  update public.coupon_redemptions set status = 'redeemed' where id = s.coupon_redemption_id and status = 'reserved';

  insert into public.enrollments (student_id, course_id, status, modality, enrolled_at, last_activity_at)
  values (s.student_id, s.course_id, 'active', s.modality, now(), now())
  on conflict (student_id, course_id) do update set modality = excluded.modality, last_activity_at = now(),
    status = case when public.enrollments.status = 'completed' then 'completed' else 'active' end
  returning * into e;

  perform private.subscription_notice(s, 'free-month', 'Tu primer mes es gratis',
    'Tu cupón cubre hasta el ' || private.fecha_es(v_end) || '. Después son ' || private.cop(s.amount) || ' al mes' ||
    case when s.payment_method_id is not null then ', que se cobran a tu medio de pago guardado. Te avisamos 3 días antes y puedes cancelar cuando quieras.'
      else '. Te avisamos 3 días antes. No te cobramos nada solos: si no pagas, el acceso queda en pausa.' end);
  return e;
end $$;
revoke all on function private.activate_free_month(uuid) from public, anon, authenticated;

create or replace function public.enroll_free_modality(p_course_id uuid, p_modality text, p_code text default null::text)
returns public.enrollments language plpgsql security definer set search_path to '' as $$
declare
  v_user uuid := auth.uid();
  v_course public.courses%rowtype;
  v_price numeric;
  v_enrollment public.enrollments%rowtype;
  v_email text;
  v_discount_id uuid;
  v_code text;
  v_amount numeric := 0;
  v_monthly boolean;
  v_redemption uuid;
  s public.subscriptions%rowtype;
begin
  if v_user is null then raise exception 'Debes iniciar sesión para inscribirte.' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = v_user and p.role = 'student' and p.is_active) then
    raise exception 'Solo una cuenta de estudiante activa puede inscribirse.' using errcode = '42501';
  end if;
  if p_modality is null or p_modality not in ('recorded', 'private', 'group') then raise exception 'Modalidad no válida.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text || ':' || p_course_id::text));
  select * into v_course from public.courses c where c.id = p_course_id and c.status = 'active' for share;
  if not found then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
  if not v_course.enrollment_open then raise exception 'Las inscripciones de este curso abren pronto.' using errcode = '22023'; end if;
  v_price := private.modality_price(v_course, p_modality);
  if v_price is null then raise exception 'Esta modalidad no está disponible para este curso.' using errcode = '22023'; end if;
  v_monthly := v_price > 0 and p_modality in ('private', 'group');
  if v_price > 0 and coalesce(btrim(p_code), '') = '' then
    raise exception 'Esta modalidad requiere completar el pago antes de inscribirse.' using errcode = '22023';
  end if;

  select * into v_enrollment from public.enrollments e where e.student_id = v_user and e.course_id = p_course_id for update;
  if found and v_enrollment.status <> 'cancelled' then
    raise exception 'Ya tienes una inscripción en este curso.' using errcode = '23505';
  end if;

  if v_monthly then
    if upper(v_course.currency) <> 'COP' then raise exception 'La suscripción solo está disponible en pesos colombianos.' using errcode = '22023'; end if;
    -- Un solo mes gratis por curso: no se puede cancelar y volver a empezar con otro cupón.
    if exists (select 1 from public.subscriptions x where x.student_id = v_user and x.course_id = p_course_id and x.started_at is not null) then
      raise exception 'Los cupones del 100 %% son solo para tu primer mes en un curso. Puedes inscribirte pagando la mensualidad.' using errcode = '22023';
    end if;
    -- Reemplaza una inscripción que quedó a medias, y libera su cupón antes de revisar el nuevo.
    select * into s from public.subscriptions x where x.student_id = v_user and x.course_id = p_course_id and x.status <> 'cancelled' for update;
    if found then
      if exists (select 1 from public.invoices i where i.subscription_id = s.id and i.status = 'pending' and i.channel <> 'checkout') then
        raise exception 'Estamos confirmando un pago de este curso. Espera un momento.' using errcode = '55000';
      end if;
      perform private.end_subscription(s.id, 'cancelled');
    end if;
  end if;

  if v_price > 0 then
    -- Bloquea el cupón para que dos personas no usen el último cupo a la vez.
    perform 1 from public.discount_codes d where d.code = upper(btrim(p_code)) for update;
    select x.discount_id, x.code, x.amount into v_discount_id, v_code, v_amount from private.coupon_discount(v_course, v_price, p_code, v_user) x;
    if v_price - v_amount > 0 then
      raise exception 'Con este cupón aún queda un valor por pagar.' using errcode = '22023';
    end if;
    update public.discount_codes set current_uses = current_uses + 1 where id = v_discount_id;
    insert into public.coupon_redemptions (code, status, original_amount, discount_amount, final_amount, user_id, discount_code_id)
    values (v_code, case when v_monthly then 'reserved' else 'redeemed' end, v_price, v_amount, 0, v_user, v_discount_id)
    returning id into v_redemption;
  end if;

  if v_monthly then
    insert into public.subscriptions (student_id, course_id, modality, status, amount, first_discount, coupon_redemption_id, due_on, consent_at, consent_text)
    values (v_user, p_course_id, p_modality,
      case when p_modality = 'group' and v_course.group_started_on is null then 'waiting' else 'pending' end,
      v_price, v_price, v_redemption, null, now(),
      'v1 · Primer mes gratis con cupón. Sin cobro automático: pago cada mes por mi cuenta para conservar el acceso y puedo cancelar cuando quiera.')
    returning * into s;
    if s.status = 'waiting' then
      perform private.subscription_notice(s, 'waiting:' || extract(epoch from now())::bigint, 'Cupo apartado',
        'Apartaste tu cupo en el grupo. Tu primer mes es gratis y empieza el día que el grupo abra: te avisamos.');
      return null; -- Todavía no hay inscripción: empieza cuando el grupo abra.
    end if;
    return private.activate_free_month(s.id);
  end if;

  if v_enrollment.id is not null then
    update public.lesson_progress lp set status = 'not_started', progress_percent = 0, last_viewed_at = null, completed_at = null, updated_at = now()
    where lp.enrollment_id = v_enrollment.id;
    update public.enrollments e set status = 'active', progress_percent = 0, completed_at = null, modality = p_modality,
      last_activity_at = now(), enrolled_at = now(), updated_at = now()
    where e.id = v_enrollment.id returning * into v_enrollment;
  else
    insert into public.enrollments (student_id, course_id, status, modality, last_activity_at)
    values (v_user, p_course_id, 'active', p_modality, now()) returning * into v_enrollment;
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
end $$;

-- Cambia solo las líneas indicadas; si alguna no aparece una sola vez, la migración se detiene.
create function pg_temp.patch(p_fn regproc, p_old text, p_new text) returns void language plpgsql as $$
declare v_def text := replace(pg_get_functiondef(p_fn), E'\r', '');
begin
  if (length(v_def) - length(replace(v_def, p_old, ''))) <> length(p_old) then
    raise exception 'No se encontró una sola vez en %: %', p_fn, p_old;
  end if;
  execute replace(v_def, p_old, p_new);
end $$;

-- Al abrir el grupo, quien apartó con un cupón del 100 % empieza su mes gratis ese mismo día.
select pg_temp.patch('public.set_course_group_open'::regproc,
$a$  loop
    perform private.subscription_notice(s, 'group:'$a$,
$b$  loop
    if s.first_discount >= s.amount then
      perform private.activate_free_month(s.id);
      continue;
    end if;
    perform private.subscription_notice(s, 'group:'$b$);

-- Un curso con inscripciones cerradas tampoco se puede comprar ni tomar gratis llamando directo a la base.
select pg_temp.patch('public.prepare_course_checkout'::regproc,
$a$  IF NOT v_course.offers_recorded AND (v_course.offers_private OR v_course.offers_group) THEN$a$,
$b$  IF NOT v_course.enrollment_open THEN RAISE EXCEPTION 'Las inscripciones de este curso abren pronto.' USING ERRCODE = '22023'; END IF;
  IF NOT v_course.offers_recorded AND (v_course.offers_private OR v_course.offers_group) THEN$b$);

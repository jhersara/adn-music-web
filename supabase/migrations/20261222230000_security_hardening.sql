-- Endurecimiento de seguridad (auditoría del 22 de diciembre de 2026).
-- Cada bloque corrige una falla demostrada con una prueba de ataque deshecha (rollback).

-- ───────── 1. Quién pertenece a una clase ─────────
-- Antes bastaba estar inscrito en el curso: un estudiante podía leer y entrar a la clase 1 a 1 de otro,
-- un pregrabado podía entrar a las grupales y una cuenta pausada conservaba sus clases 1 a 1.

create or replace function private.student_in_session(p_session public.class_sessions, p_student_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select case
    when p_session.student_id is not null then
      p_session.student_id = p_student_id
      and (p_session.course_id is null or exists (
        select 1 from public.enrollments e
        where e.course_id = p_session.course_id and e.student_id = p_student_id and e.status in ('active', 'completed')))
    else exists (
      select 1 from public.enrollments e
      where e.course_id = p_session.course_id and e.student_id = p_student_id and e.status = 'active'
        -- Sin modalidad = inscripción hecha a mano por la academia: conserva las clases en vivo.
        and e.modality is distinct from 'recorded')
  end
$$;
revoke all on function private.student_in_session(public.class_sessions, uuid) from public, anon, authenticated;

create or replace function private.is_class_session_participant(p_session_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (
    select 1
    from public.class_sessions s
    join public.profiles p on p.id = auth.uid() and p.is_active and p.role = 'student'
    where s.id = p_session_id
      -- Sus clases 1 a 1 ya dadas siguen en su historial aunque pause o cancele.
      and (private.student_in_session(s, p.id) or (s.student_id = p.id and s.ends_at < now()))
  )
$$;

-- ───────── 2. Cuentas desactivadas ─────────

create or replace function private.has_course_enrollment(p_course_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (
    select 1
    from public.enrollments e
    join public.profiles p on p.id = e.student_id and p.is_active
    where e.course_id = p_course_id
      and e.student_id = auth.uid()
      and e.status in ('active', 'completed')
  )
$$;

create or replace function private.is_form_manager(p_form_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from public.forms f
    where f.id = p_form_id
      and (
        private.is_admin()
        or (f.course_id is not null and private.is_course_manager(f.course_id))
        or (f.created_by = auth.uid() and exists (
          select 1 from public.profiles p where p.id = auth.uid() and p.is_active and p.role in ('teacher', 'admin')))
      )
  )
$$;

-- ───────── 3. Cambios puntuales en funciones largas ─────────
-- Reemplaza un fragmento exacto; si no aparece exactamente una vez, la migración se detiene.

create function pg_temp.patch(p_fn regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare v_def text := pg_get_functiondef(p_fn);
begin
  if (length(v_def) - length(replace(v_def, p_old, ''))) <> length(p_old) then
    raise exception 'No se encontró una sola vez el fragmento en %', p_fn;
  end if;
  execute replace(v_def, p_old, p_new);
end $$;

-- Sala en vivo: mismas reglas, y una clase cancelada ya no abre su sala.
select pg_temp.patch('private.is_live_room_member(text,uuid,uuid)',
$o$session.status <> 'completed'$o$, $n$session.status NOT IN ('completed', 'cancelled')$n$);
select pg_temp.patch('private.is_live_room_member(text,uuid,uuid)',
$o$          OR session.student_id = p_user_id
          OR (v_role = 'student' AND EXISTS (
            SELECT 1 FROM public.enrollments enrollment
            WHERE enrollment.course_id = session.course_id AND enrollment.student_id = p_user_id
              AND enrollment.status = 'active'
          ))$o$,
$n$          OR (v_role = 'student' AND private.student_in_session(session, p_user_id))$n$);

-- Un maestro desactivado tampoco entra.
select pg_temp.patch('private.is_live_room_member(text,uuid,uuid)',
$o$OR coalesce(session.teacher_id, course.teacher_id) = p_user_id$o$,
$n$OR (v_role IS NOT NULL AND coalesce(session.teacher_id, course.teacher_id) = p_user_id)$n$);

-- La lista de participantes solo trae a quienes pertenecen a esa clase.
select pg_temp.patch('private._get_live_room_access(text,uuid,uuid)',
$o$profile.id = v_session.student_id OR EXISTS (
    SELECT 1 FROM public.enrollments enrollment WHERE enrollment.course_id = v_session.course_id
      AND enrollment.student_id = profile.id AND enrollment.status = 'active'
  ));$o$,
$n$private.student_in_session(v_session, profile.id));$n$);

-- Asistencia: en una clase 1 a 1 solo aparece y se marca a su estudiante.
select pg_temp.patch('public.get_session_attendance(uuid)',
$o$WHERE e.course_id = v_session.course_id AND e.status IN ('active', 'completed');$o$,
$n$WHERE e.course_id = v_session.course_id AND e.status IN ('active', 'completed')
      AND (v_session.student_id = p.id
        OR (v_session.student_id IS NULL AND (e.modality IS DISTINCT FROM 'recorded' OR a.id IS NOT NULL)));$n$);
select pg_temp.patch('public.save_session_attendance(uuid,jsonb)',
$o$        AND e.status IN ('active', 'completed');$o$,
$n$        AND e.status IN ('active', 'completed')
        AND (v_session.student_id IS NULL OR v_session.student_id = v_student_id);$n$);

-- Recordatorios: no avisar a los demás de una clase 1 a 1, ni a los pregrabados de una grupal.
select pg_temp.patch('public.sync_upcoming_class_reminders()',
$o$AND enrollment.course_id = session.course_id AND enrollment.status = 'active'$o$,
$n$AND enrollment.course_id = session.course_id
        AND private.student_in_session(session, enrollment.student_id)$n$);

-- El aula del estudiante no recibe los datos internos del curso.
select pg_temp.patch('public.get_course_curriculum(uuid)',
$o$'course', to_jsonb(v_course),$o$,
$n$'course', CASE WHEN v_student_view
      THEN to_jsonb(v_course) - ARRAY['commission_rate', 'review_notes', 'submitted_at', 'reviewed_at', 'reviewed_by']
      ELSE to_jsonb(v_course) END,$n$);

-- La portada debe estar en el almacenamiento de la academia y en la carpeta del maestro.
select pg_temp.patch('public.save_teacher_course(uuid,jsonb)',
$o$position('/storage/v1/object/public/course-media/teacher-courses/' || v_user_id::text || '/' in v_image) = 0$o$,
$n$v_image !~ ('^https://qudiuffkkwtgbvykgfmz\.supabase\.co/storage/v1/object/public/course-media/teacher-courses/' || v_user_id::text || '/[A-Za-z0-9._-]+$')$n$);

-- El correo vive en auth.users, no en profiles: la función fallaba siempre.
select pg_temp.patch('public.get_managed_form_responses(uuid)', $o$'email', p.email$o$, $n$'email', u.email$n$);
select pg_temp.patch('public.get_managed_form_responses(uuid)',
$o$JOIN public.profiles p ON p.id = r.user_id$o$,
$n$JOIN public.profiles p ON p.id = r.user_id LEFT JOIN auth.users u ON u.id = p.id$n$);

-- Wompi solo cobra en pesos.
select pg_temp.patch('public.create_custom_class_request(uuid,text,text,timestamptz,integer)', $o$'USD'$o$, $n$'COP'$n$);

-- ───────── 4. Cupones e inscripciones gratis ─────────

-- Bloquea el cupón para que dos personas no usen el último cupo a la vez.
select pg_temp.patch('public.enroll_free_modality(uuid,text,text)',
$o$    select x.discount_id, x.code, x.amount into$o$,
$n$    perform 1 from public.discount_codes d where d.code = upper(btrim(p_code)) for update;
    select x.discount_id, x.code, x.amount into$n$);

-- La inscripción gratis antigua no guardaba la modalidad y abría también las de pago.
create or replace function public.enroll_in_free_course(p_course_id uuid)
returns public.enrollments language plpgsql security definer set search_path to '' as $$
declare
  v_course public.courses%rowtype;
  v_modality text;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión para inscribirte.' using errcode = '28000'; end if;
  select * into v_course from public.courses c where c.id = p_course_id and c.status = 'active';
  if not found then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
  select m into v_modality
  from unnest(array['recorded', 'group', 'private']) with ordinality as x(m, n)
  where private.modality_price(v_course, m) = 0
  order by n limit 1;
  if v_modality is null then
    raise exception 'Este curso requiere completar el pago antes de inscribirse.' using errcode = '22023';
  end if;
  return public.enroll_free_modality(p_course_id, v_modality, null);
end $$;

select pg_temp.patch('public.prepare_course_checkout(uuid,text,text,text)',
$o$(student_id, course_id, status, progress_percent, enrolled_at, last_activity_at)
      VALUES (v_user_id, v_course.id, 'active', 0, now(), now())$o$,
$n$(student_id, course_id, status, modality, progress_percent, enrolled_at, last_activity_at)
      VALUES (v_user_id, v_course.id, 'active', CASE WHEN v_course.offers_recorded THEN 'recorded' END, 0, now(), now())$n$);
select pg_temp.patch('public.prepare_course_checkout(uuid,text,text,text)',
$o$UPDATE public.enrollments SET status = 'active', progress_percent = 0,$o$,
$n$UPDATE public.enrollments SET status = 'active', modality = CASE WHEN v_course.offers_recorded THEN 'recorded' ELSE modality END, progress_percent = 0,$n$);

-- Con Wompi el enlace de pago ya existe: liberar el cupón permitía pagar con descuento y volver a usarlo.
select pg_temp.patch('public.fail_payment_checkout(uuid,text)',
$o$IF v_invoice.stripe_payment_id IS NOT NULL THEN$o$,
$n$IF v_invoice.stripe_payment_id IS NOT NULL OR v_invoice.payment_provider = 'wompi' THEN$n$);
-- Y si un pago rechazado se aprueba después con el mismo recibo, el cupón vuelve a contar como usado.
select pg_temp.patch('public.process_payment_webhook(text,text,text,text,text,text,bigint,text)',
$o$      IF FOUND THEN UPDATE public.coupon_redemptions SET status = 'redeemed' WHERE id = v_redemption.id; END IF;$o$,
$n$      IF FOUND THEN UPDATE public.coupon_redemptions SET status = 'redeemed' WHERE id = v_redemption.id;
      ELSE
        WITH again AS (
          UPDATE public.coupon_redemptions SET status = 'redeemed'
          WHERE invoice_id = v_invoice.id AND status = 'released' RETURNING discount_code_id
        )
        UPDATE public.discount_codes d SET current_uses = d.current_uses + 1 FROM again WHERE d.id = again.discount_code_id;
      END IF;$n$);

-- ───────── 5. Enlaces, imágenes y tamaños ─────────

alter table public.class_sessions add constraint ck_class_sessions_meeting_url_https
  check (meeting_url is null or meeting_url ~* '^https?://[^[:space:]]+$');
alter table public.educational_resources add constraint ck_educational_resources_url_safe
  check (url is null or url ~* '^(https?|storage)://[^[:space:]]+$');
alter table public.profiles add constraint ck_profiles_avatar_url_own
  check (avatar_url is null or avatar_url ~ '^https://qudiuffkkwtgbvykgfmz\.supabase\.co/storage/v1/object/public/[^[:space:]]+$');
alter table public.profiles add constraint ck_profiles_bio_length
  check (bio is null or char_length(bio) <= 5000);

-- ───────── 6. Datos internos de los cursos (comisión y notas de revisión) ─────────

create function public.get_course_review_info(p_course_id uuid)
returns table (commission_rate numeric, review_notes text, submitted_at timestamptz, reviewed_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select c.commission_rate, c.review_notes, c.submitted_at, c.reviewed_at
  from public.courses c
  where c.id = p_course_id and private.is_course_manager(c.id)
$$;
revoke all on function public.get_course_review_info(uuid) from public, anon;
grant execute on function public.get_course_review_info(uuid) to authenticated;

-- Los visitantes leen todas las columnas menos las internas. Una columna nueva pública necesita su propio grant.
do $$
declare v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'courses'
    and column_name not in ('commission_rate', 'review_notes', 'submitted_at', 'reviewed_at', 'reviewed_by');
  revoke select on public.courses from anon;
  execute format('grant select (%s) on public.courses to anon', v_cols);
end $$;

-- ───────── 7. Insignias de maestros ─────────
-- La regla miraba el nombre de la persona en vez del nombre del archivo: ninguna subida pasaba.
alter policy teacher_badges_admin_upload on storage.objects
  with check (
    bucket_id = 'teacher-badges' and private.is_admin()
    and exists (
      select 1 from public.profiles p
      where p.id::text = (storage.foldername(objects.name))[1] and p.role = 'teacher')
  );

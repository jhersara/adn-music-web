-- Borrar cuentas desde el panel de administración.
-- Se elimina la cuenta con sus datos personales y académicos. Si tiene pagos, nómina o contratos registrados,
-- no se borra: esos registros se conservan para la contabilidad y la cuenta se puede desactivar.

create or replace function private.user_deletion_block(p_user_id uuid)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if exists (select 1 from public.invoices i where (i.user_id = p_user_id or i.teacher_id = p_user_id) and i.status in ('paid', 'refunded')) then
    return 'Tiene pagos registrados y hay que conservarlos para la contabilidad.';
  end if;
  -- Un PSE puede confirmarse horas después: si se borra antes, el dinero llegaría sin dueño.
  if exists (select 1 from public.invoices i where i.user_id = p_user_id and i.status = 'pending' and i.created_at > now() - interval '3 days') then
    return 'Tiene un pago en proceso. Espera a que se confirme o venza (máximo 3 días).';
  end if;
  if exists (select 1 from public.teacher_payments t where t.teacher_id = p_user_id)
    or exists (select 1 from public.teacher_payrolls t where t.teacher_id = p_user_id)
    or exists (select 1 from public.payouts t where t.teacher_id = p_user_id)
    or exists (select 1 from public.teacher_contracts t where t.teacher_id = p_user_id)
    or exists (select 1 from public.teacher_class_logs t where t.teacher_id = p_user_id)
    or exists (select 1 from public.teacher_balances t where t.teacher_id = p_user_id and (t.total_sales <> 0 or t.pending_amount <> 0 or t.paid_amount <> 0)) then
    return 'Tiene clases registradas, contratos o pagos de maestro que hay que conservar.';
  end if;
  return null;
end
$function$;
revoke all on function private.user_deletion_block(uuid) from public, anon, authenticated;

/** Qué se perdería al borrar la cuenta, para mostrarlo antes de confirmar. */
create or replace function public.get_admin_user_deletion(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'Se requiere una cuenta administradora activa.' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then raise exception 'Usuario no encontrado.' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'blocked', case when p_user_id = auth.uid() then 'No puedes borrar tu propia cuenta.' else private.user_deletion_block(p_user_id) end,
    'enrollments', (select count(*) from public.enrollments e where e.student_id = p_user_id and e.status <> 'cancelled'),
    'subscriptions', (select count(*) from public.subscriptions s where s.student_id = p_user_id and s.status <> 'cancelled'),
    'certificates', (select count(*) from public.certificates c where c.student_id = p_user_id),
    'courses', (select count(*) from public.courses c where c.teacher_id = p_user_id),
    'reviews', (select count(*) from public.reviews r where r.teacher_id = p_user_id or r.student_id = p_user_id)
  );
end
$function$;
revoke all on function public.get_admin_user_deletion(uuid) from public, anon;
grant execute on function public.get_admin_user_deletion(uuid) to authenticated;

/** Borra la cuenta. Devuelve los archivos personales que quedaron en Storage para que el panel los elimine. */
create or replace function public.delete_admin_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_admin uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_block text;
  v_files jsonb;
begin
  if not private.is_admin() then raise exception 'Se requiere una cuenta administradora activa.' using errcode = '42501'; end if;
  if p_user_id = v_admin then raise exception 'No puedes borrar tu propia cuenta.' using errcode = '42501'; end if;
  -- El mismo candado que usa el cambio de rol: dos administradores no pueden borrarse a la vez.
  perform pg_advisory_xact_lock(hashtextextended('adn_music_admin_role_changes', 0));
  if not private.is_admin() then raise exception 'Se requiere una cuenta administradora activa.' using errcode = '42501'; end if;
  select * into v_profile from public.profiles p where p.id = p_user_id for update;
  if not found then raise exception 'Usuario no encontrado.' using errcode = 'P0002'; end if;
  v_block := private.user_deletion_block(p_user_id);
  if v_block is not null then raise exception '% Puedes desactivar la cuenta.', v_block using errcode = '55000'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('bucket', o.bucket_id, 'name', o.name)), '[]'::jsonb) into v_files
  from storage.objects o
  where (o.bucket_id = 'course-media' and o.name like 'avatars/' || p_user_id::text || '/%')
    or (o.bucket_id in ('teacher-badges', 'assignment-submissions', 'form-submissions') and o.name like p_user_id::text || '/%');

  -- Suscripciones, cupones y facturas que nunca se pagaron.
  delete from public.subscriptions s where s.student_id = p_user_id;
  update public.discount_codes d set current_uses = greatest(0, d.current_uses - r.n)
  from (select c.discount_code_id, count(*)::integer as n from public.coupon_redemptions c where c.user_id = p_user_id and c.status = 'reserved' group by 1) r
  where d.id = r.discount_code_id;
  delete from public.coupon_redemptions c where c.user_id = p_user_id;
  delete from public.invoices i where i.user_id = p_user_id;

  -- Lo que hizo como estudiante. Las inscripciones arrastran notas y avance de lecciones.
  delete from public.certificates c where c.student_id = p_user_id;
  delete from public.quiz_attempts q where q.student_id = p_user_id;
  delete from public.assignment_submissions a where a.student_id = p_user_id;
  delete from public.attendances a where a.student_id = p_user_id;
  delete from public.form_responses f where f.user_id = p_user_id;
  delete from public.enrollments e where e.student_id = p_user_id;
  delete from public.reviews r where r.teacher_id = p_user_id or r.student_id = p_user_id;

  -- Avisos, salas y clases.
  delete from public.email_notifications n where n.user_id = p_user_id;
  delete from public.class_reminders r where r.user_id = p_user_id;
  delete from public.live_signals l where l.sender_id = p_user_id;
  delete from public.meeting_room_participants m where m.user_id = p_user_id;
  delete from public.custom_class_requests c where c.student_id = p_user_id or c.teacher_id = p_user_id;
  update public.class_sessions c set status = 'cancelled' where c.student_id = p_user_id and c.status = 'scheduled' and c.starts_at > now();

  -- El material de los cursos es de la academia: queda a nombre de quien borra la cuenta.
  update public.assignments x set teacher_id = v_admin where x.teacher_id = p_user_id;
  update public.rubrics x set teacher_id = v_admin where x.teacher_id = p_user_id;
  update public.quizzes x set created_by = v_admin where x.created_by = p_user_id;
  update public.educational_resources x set created_by = v_admin where x.created_by = p_user_id;
  update public.forms x set created_by = v_admin where x.created_by = p_user_id;
  update public.daily_verses x set created_by = v_admin where x.created_by = p_user_id;
  update public.meeting_rooms x set created_by = v_admin where x.created_by = p_user_id;
  update public.attendances x set marked_by = v_admin where x.marked_by = p_user_id;
  update public.payouts x set created_by = v_admin where x.created_by = p_user_id;
  update public.teacher_payments x set created_by = v_admin where x.created_by = p_user_id;
  update public.teacher_payrolls x set generated_by = v_admin where x.generated_by = p_user_id;
  delete from public.teacher_payment_methods t where t.teacher_id = p_user_id;
  delete from public.teacher_balances t where t.teacher_id = p_user_id;

  -- La cuenta de acceso arrastra el perfil, los avisos del panel y los medios de pago.
  delete from auth.users u where u.id = p_user_id;
  return jsonb_build_object('name', v_profile.name, 'role', v_profile.role, 'files', v_files);
end
$function$;
revoke all on function public.delete_admin_user(uuid) from public, anon;
grant execute on function public.delete_admin_user(uuid) to authenticated;

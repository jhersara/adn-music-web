-- Cursos publicados con las inscripciones cerradas ("Inscripciones pronto").
-- El curso se ve en la web con sus precios, pero nadie puede inscribirse hasta que el administrador lo abra.
alter table public.courses add column if not exists enrollment_open boolean not null default true;

comment on column public.courses.enrollment_open is
  'false = el curso se ve en la web con la etiqueta "Inscripciones pronto" y la base rechaza inscripciones y pagos de estudiantes.';

-- Las políticas de courses ya limitan INSERT y UPDATE a administradores.
grant select (enrollment_open) on public.courses to anon, authenticated;
grant insert (enrollment_open), update (enrollment_open) on public.courses to authenticated;

/*
 * Revisa en la base lo mismo que muestra la web: sin esto, alguien podría llamar directo a la función de inscripción.
 * Solo frena al propio estudiante. El administrador puede inscribir a mano, y la confirmación de un pago
 * ya hecho (webhook, sin usuario) siempre pasa.
 */
create or replace function private.require_open_enrollment()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_buyer uuid;
begin
  if v_user is null or new.course_id is null then return new; end if;
  -- to_jsonb: la misma función sirve para enrollments (student_id) e invoices (user_id).
  v_buyer := coalesce(to_jsonb(new) ->> 'student_id', to_jsonb(new) ->> 'user_id')::uuid;
  if v_buyer is distinct from v_user or private.is_admin() then return new; end if;
  if exists (select 1 from public.courses c where c.id = new.course_id and not c.enrollment_open) then
    raise exception 'Las inscripciones de este curso abren pronto.' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function private.require_open_enrollment() from public, anon, authenticated;

drop trigger if exists trg_enrollments_require_open on public.enrollments;
create trigger trg_enrollments_require_open
  before insert on public.enrollments
  for each row execute function private.require_open_enrollment();

-- Volver a inscribirse después de haber cancelado.
drop trigger if exists trg_enrollments_reopen_require_open on public.enrollments;
create trigger trg_enrollments_reopen_require_open
  before update of status on public.enrollments
  for each row when (old.status = 'cancelled' and new.status <> 'cancelled')
  execute function private.require_open_enrollment();

drop trigger if exists trg_invoices_require_open on public.invoices;
create trigger trg_invoices_require_open
  before insert on public.invoices
  for each row when (new.purchase_type = 'course')
  execute function private.require_open_enrollment();

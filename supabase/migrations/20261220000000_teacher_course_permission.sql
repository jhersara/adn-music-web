-- Permiso para que un maestro cree sus propios cursos.
-- Desde ahora los cursos los crea la academia; un administrador da este permiso maestro por maestro.
-- Todos empiezan sin permiso (también los maestros que ya existen).

alter table public.profiles
  add column if not exists can_create_courses boolean not null default false;

comment on column public.profiles.can_create_courses is
  'Si el maestro puede crear sus propios cursos desde su panel. Solo un administrador lo cambia.';

-- Solo un administrador puede dar o quitar el permiso.
create or replace function public.set_teacher_course_permission(p_teacher_id uuid, p_allowed boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Solo un administrador puede cambiar este permiso.' using errcode = '42501';
  end if;
  update public.profiles set can_create_courses = coalesce(p_allowed, false) where id = p_teacher_id;
  if not found then
    raise exception 'No existe ese usuario.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.set_teacher_course_permission(uuid, boolean) from public, anon;
grant execute on function public.set_teacher_course_permission(uuid, boolean) to authenticated;

-- save_teacher_course: crear un curso nuevo exige el permiso. Editar los que ya tiene sigue igual.
do $$
declare
  d text := pg_get_functiondef('public.save_teacher_course(uuid, jsonb)'::regprocedure);
  marker text := E'  if p_course_id is null then\n    v_slug :=';
begin
  if position('can_create_courses' in d) > 0 then
    return;
  end if;
  if position(marker in d) = 0 then
    raise exception 'save_teacher_course cambió: no se encontró dónde poner el permiso.';
  end if;
  d := replace(d, marker, E'  if p_course_id is null then\n'
    || E'    if not exists (select 1 from public.profiles p where p.id = v_user_id and p.can_create_courses) then\n'
    || E'      raise exception ''La academia aún no te ha dado permiso para crear cursos.'' using errcode = ''42501'';\n'
    || E'    end if;\n'
    || E'    v_slug :=');
  execute d;
end;
$$;

-- Temario público de un curso: solo títulos, duración y si es clase de muestra.
-- No expone el contenido de las lecciones. Solo cursos activos y lecciones publicadas.
create or replace function public.course_outline(p_course_id uuid)
returns table (
  module_id uuid,
  module_title text,
  module_order int,
  lesson_title text,
  lesson_order int,
  duration_minutes int,
  is_preview boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.title::text, m.sort_order::int, l.title::text, l.sort_order::int,
         coalesce(l.duration_minutes, 0)::int, coalesce(l.is_preview, false)
  from public.course_modules m
  join public.courses c on c.id = m.course_id and c.status = 'active'
  left join public.course_lessons l on l.module_id = m.id and l.is_published
  where m.course_id = p_course_id
  order by m.sort_order, m.created_at, l.sort_order, l.created_at;
$$;

revoke all on function public.course_outline(uuid) from public;
grant execute on function public.course_outline(uuid) to anon, authenticated;

-- Analítica del sitio público para el panel (solo lectura).
-- Separa el sitio público de los paneles, cuenta visitas (sesiones) además de páginas vistas,
-- y agrega vistas por curso y por hora. Fechas y horas en hora de Colombia.

create or replace function public.get_admin_site_analytics(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 7), 90);
  v_since timestamptz := now() - make_interval(days => v_days);
  v_tz text := 'America/Bogota';
  v_result jsonb;
begin
  if not private.is_admin() then
    raise exception 'Se requiere una cuenta administradora activa.' using errcode = '42501';
  end if;

  with ev as (
    select e.event_name, e.page_path, e.session_id, e.occurred_at,
      not (
        e.page_path like '/admin%' or e.page_path like '/docente%' or e.page_path like '/panel%'
        or e.page_path like '/cuenta%' or e.page_path like '/propuesta%' or e.page_path like '/dashboard%'
        or e.page_path like '/pago%' or e.page_path like '/auth%'
      ) as is_public
    from public.analytics_events e
    where e.occurred_at >= v_since
  ),
  pv as (select * from ev where event_name = 'page_view' and is_public),
  days as (
    select generate_series((now() at time zone v_tz)::date - (v_days - 1), (now() at time zone v_tz)::date, interval '1 day')::date as d
  ),
  daily as (
    select (occurred_at at time zone v_tz)::date as d, count(*) as views, count(distinct session_id) as visits
    from pv group by 1
  ),
  hours as (
    select h, coalesce(n, 0) as n
    from generate_series(0, 23) h
    left join (select extract(hour from occurred_at at time zone v_tz)::int as hh, count(*) as n from pv group by 1) x on x.hh = h
  ),
  pages as (
    select page_path, count(*) as views, count(distinct session_id) as visits
    from pv group by 1 order by 2 desc, 1 limit 8
  ),
  course_views as (
    select c.id, count(*) as views, count(distinct pv.session_id) as visits
    from pv join public.courses c on pv.page_path = '/cursos/' || c.slug
    group by c.id
  )
  select jsonb_build_object(
    'periodDays', v_days,
    'views', (select count(*) from pv),
    'visits', (select count(distinct session_id) from pv),
    'panelViews', (select count(*) from ev where event_name = 'page_view' and not is_public and page_path not like '/propuesta%'),
    'courseVisits', (select count(distinct session_id) from pv where page_path like '/cursos/_%'),
    'registrations', (select count(*) from ev where event_name = 'register_completed'),
    'enrollments', (select count(*) from public.enrollments where enrolled_at >= v_since and status <> 'cancelled'),
    'payments', (select count(*) from public.invoices where status = 'paid' and created_at >= v_since),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('date', to_char(days.d, 'YYYY-MM-DD'), 'views', coalesce(daily.views, 0), 'visits', coalesce(daily.visits, 0)) order by days.d), '[]'::jsonb)
      from days left join daily using (d)
    ),
    'hours', (select jsonb_agg(n order by h) from hours),
    'topPages', (select coalesce(jsonb_agg(jsonb_build_object('pagePath', page_path, 'views', views, 'visits', visits) order by views desc, page_path), '[]'::jsonb) from pages),
    'courseViews', (select coalesce(jsonb_agg(jsonb_build_object('courseId', id, 'views', views, 'visits', visits)), '[]'::jsonb) from course_views)
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.get_admin_site_analytics(integer) from public, anon;
grant execute on function public.get_admin_site_analytics(integer) to authenticated;

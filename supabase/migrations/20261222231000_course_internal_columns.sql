-- Aplicar DESPUÉS de publicar el sitio que usa get_course_review_info: la versión anterior leía estas columnas directamente.
do $$
declare v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'courses'
    and column_name not in ('commission_rate', 'review_notes', 'submitted_at', 'reviewed_at', 'reviewed_by');
  revoke select on public.courses from authenticated;
  execute format('grant select (%s) on public.courses to authenticated', v_cols);
end $$;

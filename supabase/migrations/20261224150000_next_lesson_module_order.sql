-- «Sigue donde ibas»: la siguiente lección debe respetar el orden de los módulos.
-- Antes solo miraba el número de la lección dentro de su módulo, y podía saltar a un módulo posterior.
-- Solo cambia ese orden; el resto de la función queda igual.
do $mig$
declare
  v_def text := pg_get_functiondef('public.get_my_enrollment_overview'::regproc);
  v_old constant text := 'ORDER BY l.sort_order, l.created_at';
  v_new constant text := 'ORDER BY m.sort_order, m.created_at, l.sort_order, l.created_at';
begin
  if position(v_new in v_def) > 0 then
    return;
  end if;
  if position(v_old in v_def) = 0 then
    raise exception 'get_my_enrollment_overview cambió: revisar a mano el orden de la siguiente lección';
  end if;
  execute replace(v_def, v_old, v_new);
end
$mig$;

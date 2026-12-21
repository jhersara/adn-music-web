-- Límite de intentos para entrar, registrarse y escribir el código del correo.
--
-- El sitio llama a Supabase Auth desde su servidor, así que Supabase ve siempre la IP del servidor
-- y no la de cada visitante: sin esto, un script podría probar contraseñas sin freno a través del
-- sitio (o agotar el límite de Supabase para todos). El servidor del sitio cuenta aquí los intentos
-- por visitante y por correo, y frena al que se pasa.
--
-- Cada «bucket» es un hash SHA-256 (64 caracteres hex) que arma el servidor con una clave privada:
-- la tabla nunca guarda correos ni IPs, y quien llame a la función directamente no puede adivinar
-- el bucket de un correo ajeno para bloquearlo.
-- Cambio aditivo: no toca ninguna tabla existente.

create table if not exists public.auth_throttle (
  bucket text primary key check (bucket ~ '^[0-9a-f]{64}$'),
  hits integer not null default 0,
  reset_at timestamptz not null
);

alter table public.auth_throttle enable row level security;
revoke all on table public.auth_throttle from public, anon, authenticated;

comment on table public.auth_throttle is
  'Contadores de intentos de inicio de sesión, registro y códigos. Solo la función auth_throttle la usa.';

/**
 * p_hit = false: solo consulta. Devuelve true si algún bucket ya llegó a su límite.
 * p_hit = true:  suma un intento a cada bucket. Devuelve true si alguno pasó su límite.
 * Las ventanas se reinician solas al vencer.
 */
create or replace function public.auth_throttle(
  p_buckets text[],
  p_limits integer[],
  p_window_seconds integer,
  p_hit boolean
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer := coalesce(array_length(p_buckets, 1), 0);
  i integer;
  v_hits integer;
  v_blocked boolean := false;
begin
  if n = 0 or n > 4 or coalesce(array_length(p_limits, 1), 0) <> n
     or p_window_seconds is null or p_window_seconds not between 60 and 86400 then
    raise exception 'auth_throttle: argumentos no válidos' using errcode = '22023';
  end if;

  -- Limpieza ocasional de ventanas vencidas.
  if random() < 0.02 then
    delete from public.auth_throttle where reset_at < now();
  end if;

  for i in 1..n loop
    if p_buckets[i] is null or p_buckets[i] !~ '^[0-9a-f]{64}$' or p_limits[i] is null or p_limits[i] < 1 then
      raise exception 'auth_throttle: argumentos no válidos' using errcode = '22023';
    end if;

    if p_hit then
      insert into public.auth_throttle as t (bucket, hits, reset_at)
      values (p_buckets[i], 1, now() + make_interval(secs => p_window_seconds))
      on conflict (bucket) do update set
        hits = case when t.reset_at < now() then 1 else t.hits + 1 end,
        reset_at = case when t.reset_at < now() then excluded.reset_at else t.reset_at end
      returning t.hits into v_hits;
      if v_hits > p_limits[i] then v_blocked := true; end if;
    else
      select t.hits into v_hits from public.auth_throttle t
      where t.bucket = p_buckets[i] and t.reset_at >= now();
      if coalesce(v_hits, 0) >= p_limits[i] then v_blocked := true; end if;
    end if;
  end loop;

  return v_blocked;
end;
$$;

revoke all on function public.auth_throttle(text[], integer[], integer, boolean) from public;
grant execute on function public.auth_throttle(text[], integer[], integer, boolean) to anon, authenticated;

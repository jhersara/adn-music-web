-- Enlaces para invitados sin cuenta en las salas de reunión.
-- El enlace se calcula en el servidor del sitio con una clave secreta y este "nonce" (un valor al azar,
-- inútil sin la clave). Así el administrador puede volver a ver y copiar el enlace sin que la base guarde
-- el enlace mismo; la base sigue guardando solo su huella (guest_invite_token_hash).
alter table public.meeting_rooms add column if not exists guest_invite_nonce text;

create or replace function public.set_admin_meeting_guest_link(
  p_room_id uuid, p_action text, p_token_hash text default null, p_nonce text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not private.is_admin() then
    raise exception 'Se requiere una cuenta administradora activa.' using errcode = '42501';
  end if;
  if p_action = 'generate' and (p_nonce is null or p_nonce !~ '^[A-Za-z0-9_-]{16,64}$') then
    raise exception 'El enlace no es válido.' using errcode = '22023';
  end if;
  v_result := public.manage_admin_meeting_guest_invite(p_room_id, p_action, p_token_hash);
  update public.meeting_rooms
    set guest_invite_nonce = case when p_action = 'generate' then p_nonce else null end
    where id = p_room_id;
  return v_result;
end;
$$;
revoke all on function public.set_admin_meeting_guest_link(uuid, text, text, text) from public, anon;
grant execute on function public.set_admin_meeting_guest_link(uuid, text, text, text) to authenticated;

-- Al reabrir una sala terminada, su estado en vivo vuelve a empezar (si no, no se podría terminar de nuevo).
create or replace function public.reopen_admin_meeting_room(p_room_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $function$
declare
  v_room public.meeting_rooms%rowtype;
begin
  if not private.is_admin() then raise exception 'Se requiere una cuenta administradora activa.' using errcode = '42501'; end if;
  select * into v_room from public.meeting_rooms where id = p_room_id for update;
  if not found then raise exception 'Sala de reunión no encontrada.' using errcode = 'P0002'; end if;
  if v_room.status = 'cancelled' then raise exception 'Una sala cancelada no puede reabrirse.' using errcode = '23514'; end if;
  update public.meeting_rooms set status = 'scheduled', ended_at = null, updated_at = now()
  where id = p_room_id returning * into v_room;
  update public.live_room_state set ended_at = null, started_at = null
  where room_type = 'meeting' and room_id = p_room_id;
  return jsonb_build_object('id', v_room.id, 'status', v_room.status, 'endedAt', v_room.ended_at);
end;
$function$;

-- El perfil se crea al registrarse con nombre, teléfono, ciudad y país del formulario.
-- El rol NUNCA se toma de los metadatos del usuario: queda en 'student' por defecto.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  meta jsonb := coalesce(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
  IF coalesce(NEW.is_anonymous, false) THEN RETURN NEW; END IF;
  INSERT INTO public.profiles (id, name, phone, city, country)
  VALUES (
    NEW.id,
    left(COALESCE(NULLIF(btrim(meta ->> 'name'), ''), NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''), 'Estudiante'), 120),
    NULLIF(left(regexp_replace(coalesce(meta ->> 'phone', ''), '[^0-9+ ]', '', 'g'), 20), ''),
    NULLIF(left(btrim(coalesce(meta ->> 'city', '')), 80), ''),
    NULLIF(left(btrim(coalesce(meta ->> 'country', '')), 80), '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

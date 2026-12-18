-- Cursos propios de los maestros: el maestro los crea, los manda a revisión y el admin los aprueba.
-- Al venderse, la academia se queda con su comisión y el resto se suma al saldo del maestro.

-- 1) Nuevos datos del curso -------------------------------------------------------------------
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS ownership text NOT NULL DEFAULT 'academy',
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2),
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.courses
  ADD CONSTRAINT ck_courses_ownership CHECK (ownership IN ('academy', 'teacher')),
  ADD CONSTRAINT ck_courses_commission_rate CHECK (commission_rate IS NULL OR (commission_rate >= 0 AND commission_rate <= 100)),
  ADD CONSTRAINT ck_courses_review_notes CHECK (review_notes IS NULL OR char_length(review_notes) <= 4000);

-- Estados nuevos: borrador, en revisión y con cambios pedidos (ninguno sale en el catálogo).
ALTER TABLE public.courses DROP CONSTRAINT ck_courses_status_1;
ALTER TABLE public.courses
  ADD CONSTRAINT ck_courses_status_1 CHECK (status IN ('active', 'inactive', 'draft', 'pending_review', 'changes_requested'));

GRANT SELECT (ownership, commission_rate, review_notes, submitted_at, reviewed_at) ON public.courses TO authenticated;
GRANT INSERT (ownership, commission_rate, review_notes, submitted_at, reviewed_at, reviewed_by),
      UPDATE (ownership, commission_rate, review_notes, submitted_at, reviewed_at, reviewed_by)
  ON public.courses TO authenticated; -- RLS: solo el admin escribe directo en courses.

-- 2) El maestro crea o edita su curso (solo en borrador o con cambios pedidos) -------------------
CREATE OR REPLACE FUNCTION public.save_teacher_course(p_course_id uuid, p_payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_course public.courses%ROWTYPE;
  v_title text := btrim(coalesce(p_payload->>'title', ''));
  v_short text := nullif(btrim(coalesce(p_payload->>'short_description', '')), '');
  v_description text := btrim(coalesce(p_payload->>'description', ''));
  v_price numeric;
  v_category text := coalesce(p_payload->>'category', 'other');
  v_level text := coalesce(p_payload->>'level', 'all');
  v_mode text := coalesce(p_payload->>'mode', 'recorded');
  v_instrument text := nullif(btrim(coalesce(p_payload->>'instrument', '')), '');
  v_duration text := nullif(btrim(coalesce(p_payload->>'duration', '')), '');
  v_image text := nullif(btrim(coalesce(p_payload->>'image_url', '')), '');
  v_currency text;
  v_slug text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_user_id AND p.role = 'teacher' AND p.is_active) THEN
    RAISE EXCEPTION 'Solo un maestro activo puede crear cursos.' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_title) < 3 OR char_length(v_title) > 160 THEN
    RAISE EXCEPTION 'El título debe tener entre 3 y 160 caracteres.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_description) < 10 OR char_length(v_description) > 10000 THEN
    RAISE EXCEPTION 'Describe el curso con al menos 10 caracteres.' USING ERRCODE = '22023';
  END IF;
  IF v_short IS NOT NULL AND char_length(v_short) > 240 THEN
    RAISE EXCEPTION 'El resumen admite máximo 240 caracteres.' USING ERRCODE = '22023';
  END IF;
  BEGIN
    v_price := round((p_payload->>'price')::numeric, 2);
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Escribe un precio válido.' USING ERRCODE = '22023';
  END;
  IF v_price IS NULL OR v_price < 0 OR v_price > 99999999.99 THEN
    RAISE EXCEPTION 'Escribe un precio válido.' USING ERRCODE = '22023';
  END IF;
  -- La portada solo puede venir de la carpeta del propio maestro en nuestro almacenamiento.
  IF v_image IS NOT NULL AND position('/storage/v1/object/public/course-media/teacher-courses/' || v_user_id::text || '/' IN v_image) = 0 THEN
    RAISE EXCEPTION 'La portada no es válida.' USING ERRCODE = '22023';
  END IF;
  -- Los cursos de maestros se cobran en pesos: es la moneda de Wompi y de los saldos de los maestros.
  v_currency := 'COP';

  IF p_course_id IS NULL THEN
    v_slug := left(trim(both '-' from regexp_replace(lower(translate(v_title, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^a-z0-9]+', '-', 'g')), 60)
      || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
    INSERT INTO public.courses (
      title, slug, short_description, description, price, currency, category, level, mode, instrument, duration,
      image_url, status, teacher_id, ownership, featured, sort_order
    ) VALUES (
      v_title, v_slug, v_short, v_description, v_price, v_currency, v_category, v_level, v_mode, v_instrument, v_duration,
      v_image, 'draft', v_user_id, 'teacher', false, 0
    ) RETURNING * INTO v_course;
    RETURN v_course.id;
  END IF;

  SELECT * INTO v_course FROM public.courses c WHERE c.id = p_course_id FOR UPDATE;
  IF NOT FOUND OR v_course.teacher_id IS DISTINCT FROM v_user_id OR v_course.ownership <> 'teacher' THEN
    RAISE EXCEPTION 'Este curso no es tuyo.' USING ERRCODE = '42501';
  END IF;
  IF v_course.status NOT IN ('draft', 'changes_requested') THEN
    RAISE EXCEPTION 'Solo puedes cambiar los datos mientras el curso está en borrador o con cambios pedidos.' USING ERRCODE = '55000';
  END IF;

  UPDATE public.courses SET
    title = v_title, short_description = v_short, description = v_description, price = v_price,
    currency = v_currency, category = v_category, level = v_level, mode = v_mode,
    instrument = v_instrument, duration = v_duration, image_url = v_image
  WHERE id = p_course_id;
  RETURN p_course_id;
END;
$function$;

-- 3) El maestro lo manda a revisión ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_teacher_course(p_course_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_course public.courses%ROWTYPE;
BEGIN
  SELECT * INTO v_course FROM public.courses c WHERE c.id = p_course_id FOR UPDATE;
  IF NOT FOUND OR v_course.teacher_id IS DISTINCT FROM v_user_id OR v_course.ownership <> 'teacher'
     OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_user_id AND p.role = 'teacher' AND p.is_active) THEN
    RAISE EXCEPTION 'Este curso no es tuyo.' USING ERRCODE = '42501';
  END IF;
  IF v_course.status NOT IN ('draft', 'changes_requested') THEN
    RAISE EXCEPTION 'Este curso ya fue enviado a revisión.' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.course_lessons l JOIN public.course_modules m ON m.id = l.module_id
    WHERE m.course_id = p_course_id AND m.status = 'active' AND l.is_published
  ) THEN
    RAISE EXCEPTION 'Antes de enviarlo, crea al menos un módulo con una lección publicada.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.courses SET status = 'pending_review', submitted_at = now() WHERE id = p_course_id;
END;
$function$;

-- 4) El admin lo aprueba (sale en el catálogo) o pide cambios ----------------------------------
CREATE OR REPLACE FUNCTION public.review_teacher_course(p_course_id uuid, p_decision text, p_notes text, p_commission_rate numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_course public.courses%ROWTYPE;
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Solo la administración revisa cursos.' USING ERRCODE = '42501';
  END IF;
  IF p_decision NOT IN ('approve', 'changes') THEN
    RAISE EXCEPTION 'Decisión no válida.' USING ERRCODE = '22023';
  END IF;
  IF p_commission_rate IS NOT NULL AND (p_commission_rate < 0 OR p_commission_rate > 100) THEN
    RAISE EXCEPTION 'La comisión debe estar entre 0 y 100.' USING ERRCODE = '22023';
  END IF;
  IF v_notes IS NOT NULL AND char_length(v_notes) > 4000 THEN
    RAISE EXCEPTION 'Las notas admiten máximo 4000 caracteres.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_course FROM public.courses c WHERE c.id = p_course_id FOR UPDATE;
  IF NOT FOUND OR v_course.ownership <> 'teacher' THEN
    RAISE EXCEPTION 'Curso no encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF v_course.status <> 'pending_review' THEN
    RAISE EXCEPTION 'Este curso no está esperando revisión.' USING ERRCODE = '55000';
  END IF;
  IF p_decision = 'changes' AND v_notes IS NULL THEN
    RAISE EXCEPTION 'Escribe qué debe cambiar el maestro.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.courses SET
    status = CASE WHEN p_decision = 'approve' THEN 'active' ELSE 'changes_requested' END,
    commission_rate = CASE WHEN p_decision = 'approve' THEN p_commission_rate ELSE commission_rate END,
    review_notes = v_notes,
    reviewed_at = now(),
    reviewed_by = v_user_id
  WHERE id = p_course_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_teacher_course(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_teacher_course(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_teacher_course(uuid, text, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_teacher_course(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_teacher_course(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_teacher_course(uuid, text, text, numeric) TO authenticated;

-- Lo que el maestro necesita saber para poner precio: la comisión de la academia y la moneda.
CREATE OR REPLACE FUNCTION public.get_teacher_course_terms()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'commissionRate', coalesce(s.default_commission_rate, 20),
    'currency', 'COP'
  )
  FROM public.app_settings s
  WHERE s.key = 'main'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_active AND p.role IN ('teacher', 'admin'))
$function$;
REVOKE ALL ON FUNCTION public.get_teacher_course_terms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_teacher_course_terms() TO authenticated;

-- 5) Comisión en cada venta de un curso de maestro ---------------------------------------------
-- Al crear la factura: la academia se queda con su porcentaje y el resto es del maestro.
CREATE OR REPLACE FUNCTION private.set_teacher_course_commission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_course public.courses%ROWTYPE;
  v_rate numeric;
BEGIN
  IF NEW.purchase_type <> 'course' OR NEW.course_id IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO v_course FROM public.courses c WHERE c.id = NEW.course_id;
  IF NOT FOUND OR v_course.ownership <> 'teacher' OR v_course.teacher_id IS NULL THEN RETURN NEW; END IF;
  SELECT s.default_commission_rate INTO v_rate FROM public.app_settings s WHERE s.key = 'main';
  v_rate := greatest(0, least(100, coalesce(v_course.commission_rate, v_rate, 20)));
  NEW.teacher_id := v_course.teacher_id;
  NEW.academy_commission_rate := v_rate;
  NEW.academy_commission_amount := round(NEW.amount * v_rate / 100, 2);
  NEW.teacher_net_amount := NEW.amount - NEW.academy_commission_amount;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_invoices_teacher_course_commission
  BEFORE INSERT ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION private.set_teacher_course_commission();

-- Al pagarse (o reembolsarse) la factura: se suma (o se resta) en el saldo del maestro.
CREATE OR REPLACE FUNCTION private.apply_teacher_course_sale()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_sign integer;
BEGIN
  IF NEW.purchase_type <> 'course' OR NEW.teacher_id IS NULL OR coalesce(NEW.teacher_net_amount, 0) <= 0 THEN RETURN NEW; END IF;
  IF OLD.status <> 'paid' AND NEW.status = 'paid' THEN v_sign := 1;
  ELSIF OLD.status = 'paid' AND NEW.status = 'refunded' THEN v_sign := -1;
  ELSE RETURN NEW;
  END IF;
  INSERT INTO public.teacher_balances (teacher_id, currency, total_sales, total_commission, pending_amount)
  VALUES (NEW.teacher_id, NEW.currency, v_sign * NEW.amount, v_sign * NEW.academy_commission_amount, v_sign * NEW.teacher_net_amount)
  ON CONFLICT (teacher_id) DO UPDATE SET
    total_sales = public.teacher_balances.total_sales + EXCLUDED.total_sales,
    total_commission = public.teacher_balances.total_commission + EXCLUDED.total_commission,
    pending_amount = public.teacher_balances.pending_amount + EXCLUDED.pending_amount;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_invoices_teacher_course_sale
  AFTER UPDATE OF status ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION private.apply_teacher_course_sale();

REVOKE ALL ON FUNCTION private.set_teacher_course_commission() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.apply_teacher_course_sale() FROM PUBLIC, anon, authenticated;

-- 6) Portadas: cada maestro sube a su propia carpeta ----------------------------------------------
CREATE POLICY course_media_teacher_cover_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'course-media'
    AND (storage.foldername(name))[1] = 'teacher-courses'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.role = 'teacher' AND p.is_active)
  );
CREATE POLICY course_media_teacher_cover_select ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'course-media' AND (storage.foldername(name))[1] = 'teacher-courses' AND (storage.foldername(name))[2] = (SELECT auth.uid())::text);
CREATE POLICY course_media_teacher_cover_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'course-media' AND (storage.foldername(name))[1] = 'teacher-courses' AND (storage.foldername(name))[2] = (SELECT auth.uid())::text);

-- Avisos dentro de la web (campana) y registro de pagos a maestros por las ventas de sus cursos.

-- 1) Avisos ---------------------------------------------------------------------------------------
CREATE TABLE public.user_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL CHECK (char_length(title) <= 200),
  body text CHECK (body IS NULL OR char_length(body) <= 1000),
  link text CHECK (link IS NULL OR (link ~ '^/[A-Za-z0-9/_?=&%-]*$' AND char_length(link) <= 300)),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_user_notifications_user ON public.user_notifications (user_id, created_at DESC);
CREATE INDEX idx_user_notifications_unread ON public.user_notifications (user_id) WHERE read_at IS NULL;

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_notifications FROM anon, authenticated;
GRANT SELECT ON public.user_notifications TO authenticated;
GRANT UPDATE (read_at) ON public.user_notifications TO authenticated;

-- Cada quien ve y marca como leídos solo sus avisos. Nadie los crea a mano: los crea la base.
CREATE POLICY user_notifications_own_select ON public.user_notifications
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_notifications_own_update ON public.user_notifications
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION private.notify(p_user_id uuid, p_kind text, p_title text, p_body text, p_link text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  INSERT INTO public.user_notifications (user_id, kind, title, body, link)
  VALUES (p_user_id, p_kind, left(p_title, 200), left(p_body, 1000), p_link);
$function$;
REVOKE ALL ON FUNCTION private.notify(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;

-- Avisos cuando un curso de maestro cambia de estado.
CREATE OR REPLACE FUNCTION private.notify_course_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin record;
  v_teacher text;
BEGIN
  IF NEW.ownership <> 'teacher' OR NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;

  IF NEW.status = 'pending_review' THEN
    SELECT p.name INTO v_teacher FROM public.profiles p WHERE p.id = NEW.teacher_id;
    FOR v_admin IN SELECT p.id FROM public.profiles p WHERE p.role = 'admin' AND p.is_active LOOP
      PERFORM private.notify(v_admin.id, 'course_submitted', 'Curso para revisar: ' || NEW.title,
        coalesce(v_teacher, 'Un maestro') || ' envió su curso a revisión.', '/admin/cursos/' || NEW.id);
    END LOOP;
  ELSIF OLD.status = 'pending_review' AND NEW.status = 'active' AND NEW.teacher_id IS NOT NULL THEN
    PERFORM private.notify(NEW.teacher_id, 'course_approved', '¡Tu curso fue aprobado!',
      '«' || NEW.title || '» ya está en el catálogo.', '/docente/cursos/' || NEW.id);
  ELSIF NEW.status = 'changes_requested' AND NEW.teacher_id IS NOT NULL THEN
    PERFORM private.notify(NEW.teacher_id, 'course_changes', 'La academia pidió cambios en tu curso',
      '«' || NEW.title || '»: ' || coalesce(NEW.review_notes, 'revisa las notas.'), '/docente/cursos/' || NEW.id);
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.notify_course_review() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_courses_notify_review
  AFTER UPDATE OF status ON public.courses
  FOR EACH ROW EXECUTE FUNCTION private.notify_course_review();

-- Aviso al maestro cuando se vende uno de sus cursos.
CREATE OR REPLACE FUNCTION private.apply_teacher_course_sale()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_sign integer;
  v_title text;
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
  IF v_sign = 1 THEN
    SELECT c.title INTO v_title FROM public.courses c WHERE c.id = NEW.course_id;
    PERFORM private.notify(NEW.teacher_id, 'course_sale', '¡Vendiste un curso!',
      '«' || coalesce(v_title, 'Tu curso') || '»: te corresponden ' || replace(to_char(NEW.teacher_net_amount, 'FM999,999,999,990'), ',', '.') || ' ' || NEW.currency || '.',
      '/docente/pagos');
  END IF;
  RETURN NEW;
END;
$function$;

-- 2) Registrar pagos al maestro ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_teacher_payout(
  p_teacher_id uuid, p_amount numeric, p_method text, p_reference text, p_notes text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_balance public.teacher_balances%ROWTYPE;
  v_amount numeric := round(p_amount, 2);
  v_id uuid;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Solo la administración registra pagos.' USING ERRCODE = '42501';
  END IF;
  IF v_amount IS NULL OR v_amount < 0.01 THEN
    RAISE EXCEPTION 'Escribe un valor mayor que cero.' USING ERRCODE = '22023';
  END IF;
  IF p_method IS NULL OR p_method NOT IN ('nequi', 'bank_transfer', 'cash', 'other') THEN
    RAISE EXCEPTION 'Elige cómo le pagaste.' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(p_reference, '')) > 120 OR char_length(coalesce(p_notes, '')) > 500 THEN
    RAISE EXCEPTION 'La referencia o la nota son demasiado largas.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_balance FROM public.teacher_balances b WHERE b.teacher_id = p_teacher_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este maestro no tiene saldo por pagar.' USING ERRCODE = 'P0002';
  END IF;
  IF v_amount > v_balance.pending_amount THEN
    RAISE EXCEPTION 'El valor es mayor que lo que se le debe (% %).', replace(to_char(v_balance.pending_amount, 'FM999,999,999,990'), ',', '.'), v_balance.currency
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.payouts (teacher_id, amount, currency, status, method, external_reference, notes, processed_at, created_by)
  VALUES (p_teacher_id, v_amount, v_balance.currency, 'paid', p_method, nullif(btrim(p_reference), ''), nullif(btrim(p_notes), ''), now(), auth.uid())
  RETURNING id INTO v_id;

  UPDATE public.teacher_balances SET
    pending_amount = pending_amount - v_amount,
    paid_amount = paid_amount + v_amount
  WHERE teacher_id = p_teacher_id;

  PERFORM private.notify(p_teacher_id, 'payout', 'Te registramos un pago',
    'La academia te pagó ' || replace(to_char(v_amount, 'FM999,999,999,990'), ',', '.') || ' ' || v_balance.currency || ' por las ventas de tus cursos.',
    '/docente/pagos');
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.register_teacher_payout(uuid, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_teacher_payout(uuid, numeric, text, text, text) TO authenticated;

-- Reglas para terminar un curso y módulos que abre el maestro.
--  1. Las lecciones van en orden y se completan después de verlas (el tiempo lo cuenta la base).
--  2. El cuestionario y las tareas de un módulo se aprueban para pasar al siguiente.
--  3. El certificado lo aprueba el maestro (o un administrador): ya no sale solo.
--  4. Modo opcional por curso: además, cada módulo espera a que el maestro lo abra.
-- Todo es aditivo: no borra datos ni cambia avances o certificados que ya existen.

-- ---------- Tablas ----------
create table public.course_access (
  course_id uuid primary key references public.courses(id) on delete cascade,
  teacher_opens boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
comment on table public.course_access is 'Modo del curso: teacher_opens = los módulos se abren cuando el maestro lo decide.';

create table public.module_unlocks (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  -- Sin inscripción: abierto para todo el curso. Con inscripción: solo para ese estudiante.
  enrollment_id uuid references public.enrollments(id) on delete cascade,
  unlocked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint uq_module_unlocks unique nulls not distinct (module_id, enrollment_id)
);
create index ix_module_unlocks_enrollment on public.module_unlocks (enrollment_id);

create table public.certificate_reviews (
  enrollment_id uuid primary key references public.enrollments(id) on delete cascade,
  ready_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  -- Lo que faltaba al aprobar y por qué se aprobó así.
  missing text[] not null default '{}',
  note text check (note is null or char_length(note) <= 1000)
);

-- Solo se leen y escriben con las funciones de abajo.
alter table public.course_access enable row level security;
alter table public.module_unlocks enable row level security;
alter table public.certificate_reviews enable row level security;
revoke all on public.course_access, public.module_unlocks, public.certificate_reviews from anon, authenticated;

alter table public.lesson_progress
  add column seconds_spent numeric(10,1) not null default 0 check (seconds_spent >= 0),
  add column last_beat_at timestamptz;

-- ---------- Cálculos internos ----------
/* Segundos que hay que dedicarle a una lección antes de completarla. */
create function private.lesson_seconds(p_type text, p_content text, p_minutes integer)
returns integer language sql immutable set search_path to '' as $$
  select case
    when p_type = 'live' or coalesce(btrim(p_content), '') = '' then 0
    when p_type in ('video', 'audio') then case when p_minutes > 0 then least(5400, round(p_minutes * 60 * 0.7))::integer else 60 end
    when p_type = 'pdf' then case when p_minutes > 0 then least(900, p_minutes * 30) else 60 end
    when btrim(p_content) ~ '^https?://\S+$' then 60
    -- Lectura: unas 1000 letras por minuto; se pide poco más de la mitad de ese tiempo.
    else greatest(20, least(900, round(char_length(p_content) * 0.036)))::integer
  end
$$;

/* Clases en vivo del curso a las que asistió. */
create function private.classes_attended(p_enrollment_id uuid)
returns integer language sql stable security definer set search_path to '' as $$
  select count(*)::integer
  from public.enrollments e
  join public.class_sessions s on s.course_id = e.course_id and s.status <> 'cancelled'
  join public.attendances a on a.session_id = s.id and a.student_id = e.student_id and a.status in ('present', 'late')
  where e.id = p_enrollment_id
$$;

/* Tarea aprobada: calificada con al menos el 60 % (3 sobre 5). */
create function private.assignment_passed(p_assignment_id uuid, p_student_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from public.assignment_submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.assignment_id = p_assignment_id and s.student_id = p_student_id
      and s.status = 'reviewed' and s.score >= a.max_score * 0.6
  )
$$;

/* Estado de cada módulo para una inscripción. Se abre cuando el anterior está aprobado y, si el curso lo pide,
   cuando el maestro lo abre. Abrirlo para un solo estudiante se salta las dos condiciones.
   wait dice qué espera un módulo cerrado: 'previous' (aprobar lo anterior) o 'teacher' (que el maestro lo abra). */
create function private.module_status(p_enrollment_id uuid)
returns table (module_id uuid, pos integer, title text, is_open boolean, wait text, lessons_done boolean, quiz_ok boolean, tasks_ok boolean, passed boolean)
language sql stable security definer set search_path to '' as $$
  with e as (
    select x.id, x.course_id, x.student_id, x.status, coalesce(a.teacher_opens, false) as teacher_opens
    from public.enrollments x left join public.course_access a on a.course_id = x.course_id
    where x.id = p_enrollment_id
  ), m as (
    select m.id, m.title::text as title, row_number() over (order by m.sort_order, m.created_at, m.id)::integer as pos
    from public.course_modules m join e on e.course_id = m.course_id
    where m.status = 'active' and (
      exists (select 1 from public.course_lessons l where l.module_id = m.id and l.is_published)
      or exists (select 1 from public.quizzes q where q.module_id = m.id and q.status = 'published' and jsonb_array_length(q.questions) > 0))
  ), s as (
    select m.*,
      not exists (
        select 1 from public.course_lessons l
        left join public.lesson_progress lp on lp.lesson_id = l.id and lp.enrollment_id = e.id
        where l.module_id = m.id and l.is_published and lp.status is distinct from 'completed') as lessons_done,
      not exists (
        select 1 from public.quizzes q
        where q.module_id = m.id and q.status = 'published' and jsonb_array_length(q.questions) > 0
          and not exists (select 1 from public.quiz_attempts qa where qa.quiz_id = q.id and qa.enrollment_id = e.id and qa.passed)) as quiz_ok,
      not exists (
        select 1 from public.assignments a
        where a.course_id = e.course_id and a.status = 'published'
          and coalesce(a.module_id, (select l.module_id from public.course_lessons l where l.id = a.lesson_id)) = m.id
          and not private.assignment_passed(a.id, e.student_id)) as tasks_ok
    from m cross join e
  ), w as (
    select s.*, case
      when e.status = 'completed' or exists (select 1 from public.module_unlocks u where u.module_id = s.id and u.enrollment_id = e.id) then null
      when exists (select 1 from s p where p.pos < s.pos and not (p.lessons_done and p.quiz_ok and p.tasks_ok)) then 'previous'
      when e.teacher_opens and not exists (select 1 from public.module_unlocks u where u.module_id = s.id and u.enrollment_id is null) then 'teacher'
    end as wait
    from s cross join e
  )
  select w.id, w.pos, w.title, w.wait is null, w.wait, w.lessons_done, w.quiz_ok, w.tasks_ok, w.lessons_done and w.quiz_ok and w.tasks_ok from w
$$;

/* Estado de cada lección: abierta si ya la hizo, o si el módulo está abierto y las anteriores del módulo están hechas. */
create function private.lesson_status(p_enrollment_id uuid)
returns table (lesson_id uuid, module_id uuid, module_pos integer, pos integer, done boolean, is_open boolean, wait text, needed integer, spent integer)
language sql stable security definer set search_path to '' as $$
  with ls as (
    select l.id, l.module_id, ms.pos as module_pos, ms.is_open as module_open, ms.wait,
      (select e.status = 'completed' from public.enrollments e where e.id = p_enrollment_id) as finished,
      row_number() over (partition by l.module_id order by l.sort_order, l.created_at, l.id)::integer as pos,
      coalesce(lp.status = 'completed', false) as done,
      private.lesson_seconds(l.content_type, l.content, l.duration_minutes) as needed,
      floor(coalesce(lp.seconds_spent, 0))::integer as spent
    from private.module_status(p_enrollment_id) ms
    join public.course_lessons l on l.module_id = ms.module_id and l.is_published
    left join public.lesson_progress lp on lp.lesson_id = l.id and lp.enrollment_id = p_enrollment_id
  )
  select ls.id, ls.module_id, ls.module_pos, ls.pos, ls.done,
    ls.done or ls.finished or (ls.module_open and not exists (select 1 from ls p where p.module_id = ls.module_id and p.pos < ls.pos and not p.done)),
    ls.wait,
    ls.needed, ls.spent
  from ls
$$;

/* Lo que le falta para el certificado, en palabras. Vacío = cumplió todo. */
create function private.certificate_missing(p_enrollment_id uuid)
returns text[] language sql stable security definer set search_path to '' as $$
  with e as (select x.id, x.course_id, x.student_id from public.enrollments x where x.id = p_enrollment_id),
  pending as (select count(*) as n from private.lesson_status(p_enrollment_id) s where not s.done)
  select coalesce(array_agg(t.txt order by t.ord, t.txt), '{}'::text[]) from (
    select 1 as ord, case when p.n = 1 then '1 lección por completar' else p.n || ' lecciones por completar' end as txt from pending p where p.n > 0
    union all
    select 2, 'Cuestionario por aprobar: ' || q.title
    from e join public.course_modules m on m.course_id = e.course_id and m.status = 'active'
    join public.quizzes q on q.module_id = m.id and q.status = 'published' and jsonb_array_length(q.questions) > 0
    where not exists (select 1 from public.quiz_attempts qa where qa.quiz_id = q.id and qa.enrollment_id = e.id and qa.passed)
    union all
    select 3, 'Tarea por aprobar: ' || a.title
    from e join public.assignments a on a.course_id = e.course_id and a.status = 'published'
    where not private.assignment_passed(a.id, e.student_id)
  ) t
$$;

/* Cumplió todo y espera la aprobación. */
create function private.awaiting_approval(p_enrollment_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.enrollments e where e.id = p_enrollment_id and e.status = 'active')
    and exists (select 1 from private.lesson_status(p_enrollment_id))
    and not exists (select 1 from public.certificates c where c.enrollment_id = p_enrollment_id)
    and cardinality(private.certificate_missing(p_enrollment_id)) = 0
$$;

/* La primera vez que cumple todo, avisa al maestro (o a los administradores si el curso no tiene maestro). */
create function private.check_certificate_ready(p_enrollment_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v record;
begin
  if not private.awaiting_approval(p_enrollment_id) then return; end if;
  insert into public.certificate_reviews (enrollment_id, ready_at) values (p_enrollment_id, now())
  on conflict (enrollment_id) do nothing;
  if not found then return; end if;
  select p.name as student, c.title, c.id as course_id, c.teacher_id into v
  from public.enrollments e join public.profiles p on p.id = e.student_id join public.courses c on c.id = e.course_id
  where e.id = p_enrollment_id;
  if v.teacher_id is not null then
    perform private.notify(v.teacher_id, 'certificate', 'Un certificado espera tu aprobación',
      v.student || ' terminó «' || v.title || '». Revisa su trabajo y aprueba el certificado.', '/docente/avance?curso=' || v.course_id);
  else
    perform private.notify(a.id, 'certificate', 'Un certificado espera aprobación',
      v.student || ' terminó «' || v.title || '», un curso sin maestro asignado.', '/admin/certificados')
    from public.profiles a where a.role = 'admin' and a.is_active;
  end if;
end $$;

create function private.on_course_work() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  perform private.check_certificate_ready(new.enrollment_id);
  return null;
end $$;
create trigger trg_lesson_progress_ready after insert or update of status on public.lesson_progress
  for each row when (new.status = 'completed') execute function private.on_course_work();
create trigger trg_quiz_attempts_ready after insert on public.quiz_attempts
  for each row when (new.passed) execute function private.on_course_work();
create trigger trg_submissions_ready after update of status, score on public.assignment_submissions
  for each row when (new.status = 'reviewed') execute function private.on_course_work();

/* El cuestionario se presenta con el módulo abierto y sus lecciones hechas. */
create function private.require_open_quiz() returns trigger
language plpgsql security definer set search_path to '' as $$
declare
  v record;
begin
  select s.is_open, s.lessons_done into v
  from public.quizzes q join private.module_status(new.enrollment_id) s on s.module_id = q.module_id
  where q.id = new.quiz_id;
  if not found or not v.is_open then
    raise exception 'Este módulo todavía no está abierto para ti.' using errcode = '42501';
  end if;
  if not v.lessons_done then
    raise exception 'Completa las lecciones del módulo antes de presentar el cuestionario.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_quiz_attempts_require_open before insert on public.quiz_attempts
  for each row execute function private.require_open_quiz();

/* Una tarea de un módulo cerrado no se entrega, y una ya aprobada no se vuelve a enviar. */
create function private.require_open_task() returns trigger
language plpgsql security definer set search_path to '' as $$
declare
  v_module uuid;
begin
  if tg_op = 'UPDATE' and private.assignment_passed(new.assignment_id, new.student_id) then
    raise exception 'Esta tarea ya está aprobada.' using errcode = '23514';
  end if;
  select coalesce(a.module_id, l.module_id) into v_module
  from public.assignments a left join public.course_lessons l on l.id = a.lesson_id where a.id = new.assignment_id;
  if exists (select 1 from private.module_status(new.enrollment_id) s where s.module_id = v_module and not s.is_open) then
    raise exception 'El módulo de esta tarea todavía no está abierto para ti.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_submissions_require_open before insert or update of submitted_at on public.assignment_submissions
  for each row when (new.status in ('submitted', 'late')) execute function private.require_open_task();

-- ---------- Estudiante ----------
/* Suma tiempo a una lección. El reloj es el de la base: lo que diga el navegador no cuenta.
   p_count = false marca un comienzo (el video estaba en pausa): lo anterior no suma. */
create function public.track_lesson_time(p_lesson_id uuid, p_count boolean default true)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_user uuid := auth.uid();
  v_enrollment uuid;
  v_lesson public.course_lessons%rowtype;
  v_status record;
  v_last record;
  v_gap numeric;
  v_limit numeric;
  v_spent numeric;
begin
  if v_user is null then raise exception 'Debes iniciar sesión.' using errcode = '28000'; end if;
  select l.* into v_lesson from public.course_lessons l where l.id = p_lesson_id and l.is_published;
  if not found then raise exception 'Lección no encontrada.' using errcode = 'P0002'; end if;
  select e.id into v_enrollment
  from public.enrollments e
  join public.course_modules m on m.course_id = e.course_id and m.id = v_lesson.module_id
  join public.profiles p on p.id = e.student_id and p.is_active and p.role = 'student'
  where e.student_id = v_user and e.status in ('active', 'completed');
  if not found then raise exception 'No tienes una matrícula válida para esta lección.' using errcode = '42501'; end if;
  -- Un solo reloj por estudiante: dos lecciones abiertas a la vez no suman doble.
  perform pg_advisory_xact_lock(hashtextextended('lesson_time:' || v_user::text, 0));
  select s.is_open, s.needed into v_status from private.lesson_status(v_enrollment) s where s.lesson_id = p_lesson_id;
  if not found or not v_status.is_open then raise exception 'Esta lección todavía no está abierta para ti.' using errcode = '42501'; end if;

  select lp.lesson_id, lp.last_beat_at into v_last
  from public.lesson_progress lp join public.enrollments e on e.id = lp.enrollment_id
  where e.student_id = v_user and lp.last_beat_at is not null
  order by lp.last_beat_at desc limit 1;
  v_gap := case when v_last.lesson_id = p_lesson_id then extract(epoch from clock_timestamp() - v_last.last_beat_at) else 0 end;
  -- Un PDF o un enlace se leen en otra pestaña; lo demás debe reportarse seguido.
  v_limit := case when v_lesson.content_type = 'pdf' or btrim(coalesce(v_lesson.content, '')) ~ '^https?://\S+$' and v_lesson.content_type not in ('video', 'audio') then 1200 else 75 end;
  if p_count is not true or v_gap is null or v_gap < 0 or v_gap > v_limit then v_gap := 0; end if;

  insert into public.lesson_progress as x (enrollment_id, lesson_id, status, progress_percent, last_viewed_at, last_beat_at)
  values (v_enrollment, p_lesson_id, 'in_progress', 0, now(), clock_timestamp())
  on conflict (enrollment_id, lesson_id) do update
    set seconds_spent = least(x.seconds_spent + v_gap, 86400),
        status = case when x.status = 'completed' then x.status else 'in_progress' end,
        last_viewed_at = now(), last_beat_at = clock_timestamp()
  returning x.seconds_spent into v_spent;
  return jsonb_build_object('spent', floor(v_spent), 'needed', v_status.needed);
end $$;

create or replace function public.save_lesson_progress(p_lesson_id uuid, p_progress_percent integer, p_notes text default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_course_id uuid;
  v_lesson public.course_lessons%rowtype;
  v_enrollment public.enrollments%rowtype;
  v_progress public.lesson_progress%rowtype;
  v_gate record;
  v_total integer;
  v_done integer;
  v_percent integer;
  v_now timestamptz := now();
  v_status text;
begin
  if v_user_id is null then raise exception 'Debes iniciar sesión para registrar tu avance.' using errcode = '28000'; end if;
  if p_progress_percent is null or p_progress_percent < 0 or p_progress_percent > 100 then
    raise exception 'El avance debe estar entre 0 y 100.' using errcode = '22023';
  end if;
  if p_notes is not null and char_length(p_notes) > 2000 then
    raise exception 'Las notas no pueden superar los 2000 caracteres.' using errcode = '22023';
  end if;
  select p.role into v_role from public.profiles p where p.id = v_user_id and p.is_active;
  if v_role is distinct from 'student' then
    raise exception 'Solo un estudiante activo puede registrar su avance.' using errcode = '42501';
  end if;

  select l.* into v_lesson
  from public.course_lessons l
  join public.course_modules m on m.id = l.module_id and m.status = 'active'
  join public.courses c on c.id = m.course_id and c.status = 'active'
  where l.id = p_lesson_id and l.is_published;
  if not found then raise exception 'Lección no encontrada.' using errcode = 'P0002'; end if;
  select m.course_id into v_course_id from public.course_modules m where m.id = v_lesson.module_id;

  select e.* into v_enrollment
  from public.enrollments e
  where e.student_id = v_user_id and e.course_id = v_course_id and e.status in ('active', 'completed')
  for update;
  if not found then raise exception 'No tienes una matrícula válida para esta lección.' using errcode = '42501'; end if;

  select * into v_gate from private.lesson_status(v_enrollment.id) s where s.lesson_id = p_lesson_id;
  if not found or not v_gate.is_open then
    raise exception 'Esta lección todavía no está abierta para ti.' using errcode = '42501';
  end if;
  -- Una lección hecha sigue hecha: volver a verla no cierra lo que ya abrió.
  v_percent := case when v_gate.done then 100 else p_progress_percent end;
  v_status := case when v_percent >= 100 then 'completed' when v_percent > 0 then 'in_progress' else 'not_started' end;

  if v_status = 'completed' and not v_gate.done then
    if v_lesson.content_type = 'live' then
      if private.classes_attended(v_enrollment.id) <= (
        select count(*) from public.lesson_progress lp
        join public.course_lessons l on l.id = lp.lesson_id and l.content_type = 'live' and l.is_published
        where lp.enrollment_id = v_enrollment.id and lp.status = 'completed') then
        raise exception 'Podrás completarla cuando tu asistencia a la clase en vivo quede registrada.' using errcode = '23514';
      end if;
    elsif coalesce(btrim(v_lesson.content), '') = '' then
      raise exception 'Esta lección todavía no tiene material. Podrás completarla cuando tu maestro lo suba.' using errcode = '23514';
    elsif v_gate.spent + 2 < v_gate.needed then
      raise exception 'Todavía te falta ver parte de esta lección.' using errcode = '23514';
    end if;
  end if;

  insert into public.lesson_progress as x (enrollment_id, lesson_id, status, progress_percent, last_viewed_at, completed_at, notes)
  values (v_enrollment.id, p_lesson_id, v_status, v_percent, v_now, case when v_status = 'completed' then v_now end, p_notes)
  on conflict (enrollment_id, lesson_id) do update
    set status = excluded.status, progress_percent = excluded.progress_percent, last_viewed_at = excluded.last_viewed_at,
        completed_at = case when excluded.status = 'completed' then coalesce(x.completed_at, excluded.completed_at) end,
        notes = coalesce(p_notes, x.notes), updated_at = now()
  returning * into v_progress;

  select count(*), count(*) filter (where s.done) into v_total, v_done from private.lesson_status(v_enrollment.id) s;
  v_percent := case when v_total > 0 then least(100, round(v_done::numeric * 100 / v_total)::integer) else v_enrollment.progress_percent end;
  -- El curso lo da por terminado el maestro; una vez terminado, repasar no lo reabre.
  update public.enrollments e
  set progress_percent = case when e.status = 'completed' then e.progress_percent else v_percent end, last_activity_at = v_now, updated_at = v_now
  where e.id = v_enrollment.id returning * into v_enrollment;

  return jsonb_build_object('progress', to_jsonb(v_progress), 'enrollment', to_jsonb(v_enrollment),
    'awaitingApproval', private.awaiting_approval(v_enrollment.id));
end $function$;

create or replace function public.get_course_curriculum(p_course_id uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_student_view boolean;
  v_course public.courses%rowtype;
  v_enrollment public.enrollments%rowtype;
  v_modules jsonb;
  v_resources jsonb;
  v_progress jsonb := '[]'::jsonb;
  v_access jsonb;
begin
  if v_user_id is null then raise exception 'Debes iniciar sesión para acceder al contenido.' using errcode = '28000'; end if;
  select p.role into v_role from public.profiles p where p.id = v_user_id and p.is_active;
  if v_role is null or v_role not in ('student', 'teacher', 'admin') then
    raise exception 'La cuenta no tiene acceso activo.' using errcode = '42501';
  end if;
  select c.* into v_course from public.courses c where c.id = p_course_id;
  if not found then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
  v_student_view := v_role = 'student';

  select e.* into v_enrollment from public.enrollments e
  where e.course_id = p_course_id and e.student_id = v_user_id and e.status in ('active', 'completed') limit 1;
  if v_student_view then
    if v_course.status <> 'active' then raise exception 'Curso no encontrado.' using errcode = 'P0002'; end if;
    if v_enrollment.id is null then
      raise exception 'Debes tener una matrícula activa para acceder al contenido.' using errcode = '42501';
    end if;
  elsif not private.is_course_manager(p_course_id) then
    raise exception 'No tienes permisos sobre el contenido de este curso.' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(x.data order by x.sort_order, x.created_at), '[]'::jsonb) into v_modules
  from (
    select m.sort_order, m.created_at, to_jsonb(m) || jsonb_build_object(
      'open', not v_student_view or coalesce(ms.is_open, false),
      'wait', ms.wait,
      'passed', coalesce(ms.passed, false),
      'tasksOk', coalesce(ms.tasks_ok, true),
      'lessons', coalesce((
        select jsonb_agg(
          to_jsonb(l)
          || case when v_student_view then jsonb_build_object(
               'open', coalesce(ls.is_open, false), 'needed', ls.needed, 'spent', ls.spent,
               'has_content', coalesce(btrim(l.content), '') <> '') else '{}'::jsonb end
          -- El material de una lección cerrada no sale de la base.
          || case when v_student_view and not coalesce(ls.is_open, false) then jsonb_build_object('content', null) else '{}'::jsonb end
          order by l.sort_order, l.created_at)
        from public.course_lessons l
        left join private.lesson_status(v_enrollment.id) ls on v_student_view and ls.lesson_id = l.id
        where l.module_id = m.id and (not v_student_view or l.is_published)
      ), '[]'::jsonb),
      'quiz', (
        select to_jsonb(q) || jsonb_build_object(
          'question_count', jsonb_array_length(q.questions),
          'open', not v_student_view or coalesce(ms.is_open and ms.lessons_done, false),
          'questions', case
            when not v_student_view then q.questions
            when not coalesce(ms.is_open and ms.lessons_done, false) then '[]'::jsonb
            else coalesce((select jsonb_agg(question - 'correctOptionId' order by question_order)
              from jsonb_array_elements(q.questions) with ordinality as questions(question, question_order)), '[]'::jsonb) end,
          'attempts', case when v_student_view then coalesce((
            select jsonb_agg(jsonb_build_object('id', qa.id, 'score', qa.score, 'correct_count', qa.correct_count,
              'total_questions', qa.total_questions, 'passed', qa.passed, 'submitted_at', qa.submitted_at) order by qa.submitted_at desc)
            from public.quiz_attempts qa where qa.quiz_id = q.id and qa.enrollment_id = v_enrollment.id), '[]'::jsonb)
            else '[]'::jsonb end)
        from public.quizzes q
        where q.module_id = m.id and (not v_student_view or q.status = 'published') limit 1
      )) as data
    from public.course_modules m
    left join private.module_status(v_enrollment.id) ms on v_student_view and ms.module_id = m.id
    where m.course_id = p_course_id and (not v_student_view or m.status = 'active')
  ) x;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.sort_order, r.created_at), '[]'::jsonb) into v_resources
  from public.educational_resources r
  where r.course_id = p_course_id and (not v_student_view or (
    r.is_published
    and (r.lesson_id is null or exists (select 1 from private.lesson_status(v_enrollment.id) s where s.lesson_id = r.lesson_id and s.is_open))
    and (r.module_id is null or exists (select 1 from private.module_status(v_enrollment.id) s where s.module_id = r.module_id and s.is_open))));

  if v_student_view then
    select coalesce(jsonb_agg(to_jsonb(lp)), '[]'::jsonb) into v_progress from public.lesson_progress lp where lp.enrollment_id = v_enrollment.id;
    v_access := jsonb_build_object(
      'teacherOpens', coalesce((select a.teacher_opens from public.course_access a where a.course_id = p_course_id), false),
      'classesAttended', private.classes_attended(v_enrollment.id),
      'missing', to_jsonb(private.certificate_missing(v_enrollment.id)),
      'awaitingApproval', private.awaiting_approval(v_enrollment.id),
      'certificateId', (select c.id from public.certificates c where c.enrollment_id = v_enrollment.id and c.status = 'issued'));
  end if;

  return jsonb_build_object(
    'course', case when v_student_view
      then to_jsonb(v_course) - array['commission_rate', 'review_notes', 'submitted_at', 'reviewed_at', 'reviewed_by']
      else to_jsonb(v_course) end,
    'enrollment', case when v_enrollment.id is null then null else to_jsonb(v_enrollment) end,
    'modules', v_modules, 'resources', v_resources, 'progress', v_progress, 'access', v_access);
end $function$;

/* Resumen del estudiante: la lección que sigue es la primera abierta. waiting: 'review' (aprobar el certificado),
   'teacher' (que el maestro abra el módulo) o 'approve' (un cuestionario o una tarea). closedModules: los que aún no puede ver. */
do $mig$
declare
  v_def text := pg_get_functiondef('public.get_my_enrollment_overview'::regproc);
  v_new text;
begin
  v_new := replace(v_def, '''lastCompletedAt'', lesson_totals.last_completed_at',
    '''lastCompletedAt'', lesson_totals.last_completed_at,
        ''waiting'', CASE WHEN private.awaiting_approval(e.id) THEN ''review'' WHEN next_lesson.is_open = false THEN CASE next_lesson.wait WHEN ''teacher'' THEN ''teacher'' ELSE ''approve'' END
          WHEN next_lesson.id IS NULL AND lesson_totals.total_lessons > 0 AND e.status = ''active'' AND cert.id IS NULL THEN ''approve'' END,
        ''closedModules'', COALESCE((SELECT jsonb_agg(ms.module_id) FROM private.module_status(e.id) ms WHERE NOT ms.is_open), ''[]''::jsonb)');
  v_new := replace(v_new, 'SELECT l.id, l.title, l.module_id, l.duration_minutes
    FROM public.course_lessons l', 'SELECT l.id, l.title, l.module_id, l.duration_minutes, ls.is_open, ls.wait
    FROM private.lesson_status(e.id) ls JOIN public.course_lessons l ON l.id = ls.lesson_id');
  v_new := replace(v_new, 'ORDER BY m.sort_order, m.created_at, l.sort_order, l.created_at', 'ORDER BY ls.is_open DESC, ls.module_pos, ls.pos');
  if position('''waiting''' in v_new) = 0 or position('ls.is_open' in v_new) = 0 or position('ls.module_pos' in v_new) = 0 then
    raise exception 'get_my_enrollment_overview cambió: revisar a mano';
  end if;
  execute v_new;
end $mig$;

-- ---------- Maestro y administración ----------
create function public.get_course_access(p_course_id uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.is_course_manager(p_course_id) then raise exception 'Este curso no es tuyo.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'teacherOpens', coalesce((select a.teacher_opens from public.course_access a where a.course_id = p_course_id), false),
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title,
        'lessons', (select count(*) from public.course_lessons l where l.module_id = m.id and l.is_published),
        'emptyLessons', (select count(*) from public.course_lessons l where l.module_id = m.id and l.is_published and l.content_type <> 'live' and coalesce(btrim(l.content), '') = ''),
        'quiz', exists (select 1 from public.quizzes q where q.module_id = m.id and q.status = 'published' and jsonb_array_length(q.questions) > 0),
        'openForAll', exists (select 1 from public.module_unlocks u where u.module_id = m.id and u.enrollment_id is null)
      ) order by m.sort_order, m.created_at, m.id)
      from public.course_modules m where m.course_id = p_course_id and m.status = 'active' and (
        exists (select 1 from public.course_lessons l where l.module_id = m.id and l.is_published)
        or exists (select 1 from public.quizzes q where q.module_id = m.id and q.status = 'published' and jsonb_array_length(q.questions) > 0))
    ), '[]'::jsonb),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('enrollmentId', e.id, 'name', p.name, 'status', e.status,
        'lessonsTotal', t.total, 'lessonsDone', t.done,
        'classesAttended', private.classes_attended(e.id),
        'missing', to_jsonb(g.missing), 'ready', g.ready,
        'certificateId', (select c.id from public.certificates c where c.enrollment_id = e.id and c.status = 'issued'),
        'modules', coalesce((select jsonb_agg(jsonb_build_object('id', s.module_id, 'open', s.is_open, 'wait', s.wait, 'passed', s.passed,
          'own', exists (select 1 from public.module_unlocks u where u.module_id = s.module_id and u.enrollment_id = e.id)) order by s.pos)
          from private.module_status(e.id) s), '[]'::jsonb)
      ) order by g.ready desc, e.status, p.name)
      from public.enrollments e join public.profiles p on p.id = e.student_id
      cross join lateral (select count(*) as total, count(*) filter (where s.done) as done from private.lesson_status(e.id) s) t
      cross join lateral (select private.certificate_missing(e.id) as missing, private.awaiting_approval(e.id) as ready) g
      where e.course_id = p_course_id and e.status in ('active', 'paused', 'completed')
    ), '[]'::jsonb));
end $$;

create function public.set_course_access(p_course_id uuid, p_teacher_opens boolean)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v_before boolean;
begin
  if p_teacher_opens is null or not private.is_course_manager(p_course_id) then raise exception 'Este curso no es tuyo.' using errcode = '42501'; end if;
  select a.teacher_opens into v_before from public.course_access a where a.course_id = p_course_id for update;
  insert into public.course_access (course_id, teacher_opens, updated_by) values (p_course_id, p_teacher_opens, auth.uid())
  on conflict (course_id) do update set teacher_opens = excluded.teacher_opens, updated_by = excluded.updated_by, updated_at = now();
  -- Al activarlo, los módulos donde alguien ya venía estudiando quedan abiertos: nadie pierde lo que tenía a la mitad.
  if p_teacher_opens and not coalesce(v_before, false) then
    insert into public.module_unlocks (module_id, unlocked_by)
    select distinct m.id, auth.uid()
    from public.course_modules m join public.course_lessons l on l.module_id = m.id
    join public.lesson_progress lp on lp.lesson_id = l.id and lp.status in ('in_progress', 'completed')
    join public.enrollments e on e.id = lp.enrollment_id and e.status = 'active'
    where m.course_id = p_course_id
    on conflict do nothing;
  end if;
end $$;

create function public.set_module_open(p_module_id uuid, p_open boolean, p_enrollment_id uuid default null)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v record;
begin
  select m.id, m.title, m.course_id, c.title as course, coalesce(a.teacher_opens, false) as teacher_opens into v
  from public.course_modules m join public.courses c on c.id = m.course_id left join public.course_access a on a.course_id = c.id
  where m.id = p_module_id;
  if not found or p_open is null or not private.is_course_manager(v.course_id) then raise exception 'Este módulo no es de un curso tuyo.' using errcode = '42501'; end if;
  if p_enrollment_id is null and not v.teacher_opens then
    raise exception 'Activa primero «Yo abro los módulos» en este curso.' using errcode = '22023';
  end if;
  if p_enrollment_id is not null and not exists (
    select 1 from public.enrollments e where e.id = p_enrollment_id and e.course_id = v.course_id and e.status <> 'cancelled') then
    raise exception 'Ese estudiante no está en este curso.' using errcode = '22023';
  end if;

  if not p_open then
    delete from public.module_unlocks u where u.module_id = p_module_id and u.enrollment_id is not distinct from p_enrollment_id;
    return;
  end if;
  insert into public.module_unlocks (module_id, enrollment_id, unlocked_by) values (p_module_id, p_enrollment_id, auth.uid()) on conflict do nothing;
  if not found then return; end if;
  -- Un aviso por módulo y día, aunque lo cierren y lo vuelvan a abrir.
  perform private.notify(e.student_id, 'module_open', 'Tu maestro abrió un módulo', '«' || v.title || '» de ' || v.course || ' ya está disponible.', '/panel/cursos/' || v.course_id)
  from public.enrollments e
  where e.course_id = v.course_id and e.status = 'active' and (p_enrollment_id is null or e.id = p_enrollment_id)
    and not exists (select 1 from public.user_notifications n where n.user_id = e.student_id and n.kind = 'module_open'
      and n.body = '«' || v.title || '» de ' || v.course || ' ya está disponible.' and n.created_at > now() - interval '1 day');
end $$;

/* Aprueba el certificado. Si falta algo se puede aprobar igual, pero explicando por qué. */
drop function public.complete_teacher_enrollment(uuid);
create function public.complete_teacher_enrollment(p_enrollment_id uuid, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_enrollment public.enrollments%rowtype;
  v_missing text[];
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_now timestamptz := now();
  v_certificate uuid;
  v_title text;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión.' using errcode = '28000'; end if;
  select e.* into v_enrollment from public.enrollments e where e.id = p_enrollment_id for update;
  if not found then raise exception 'Matrícula no encontrada.' using errcode = 'P0002'; end if;
  if not private.is_course_manager(v_enrollment.course_id) then raise exception 'No puedes aprobar el certificado de otro curso.' using errcode = '42501'; end if;
  if v_enrollment.status = 'cancelled' then raise exception 'Una matrícula cancelada no puede completarse.' using errcode = '23514'; end if;
  if char_length(v_note) > 1000 then raise exception 'La explicación no puede superar los 1000 caracteres.' using errcode = '22023'; end if;
  v_missing := private.certificate_missing(p_enrollment_id);
  if cardinality(v_missing) > 0 and coalesce(char_length(v_note), 0) < 10 then
    raise exception 'Todavía le falta: %. Para aprobarlo así, escribe por qué (mínimo 10 letras).', array_to_string(v_missing, '; ') using errcode = '23514';
  end if;

  update public.enrollments set status = 'completed', progress_percent = 100, completed_at = coalesce(completed_at, v_now), last_activity_at = v_now, updated_at = v_now
  where id = p_enrollment_id returning * into v_enrollment;
  insert into public.certificate_reviews (enrollment_id, ready_at, approved_by, approved_at, missing, note)
  values (p_enrollment_id, v_now, auth.uid(), v_now, v_missing, v_note)
  on conflict (enrollment_id) do update set approved_by = excluded.approved_by, approved_at = excluded.approved_at, missing = excluded.missing, note = excluded.note;
  insert into public.certificates (enrollment_id, student_id, course_id, issued_at, certificate_number, status)
  values (v_enrollment.id, v_enrollment.student_id, v_enrollment.course_id, v_now,
    'ADN-' || to_char(v_now at time zone 'America/Bogota', 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), 'issued')
  on conflict (enrollment_id) do nothing returning id into v_certificate;
  if v_certificate is not null then
    select c.title into v_title from public.courses c where c.id = v_enrollment.course_id;
    perform private.notify(v_enrollment.student_id, 'certificate', '¡Tu certificado está listo!', 'Aprobaron tu certificado de «' || v_title || '».', '/panel/certificados/' || v_certificate);
  end if;
  return to_jsonb(v_enrollment);
end $$;

/* Certificados que esperan aprobación: los de sus cursos para un maestro, todos para un administrador. */
create function public.get_pending_certificates()
returns table (enrollment_id uuid, student text, course text, course_id uuid, teacher text, ready_at timestamptz)
language plpgsql stable security definer set search_path to '' as $$
begin
  return query
    select e.id, p.name::text, c.title::text, c.id, t.name::text, r.ready_at
    from public.enrollments e
    left join public.certificate_reviews r on r.enrollment_id = e.id
    join public.profiles p on p.id = e.student_id
    join public.courses c on c.id = e.course_id
    left join public.profiles t on t.id = c.teacher_id
    where e.status = 'active' and (r.enrollment_id is not null or e.progress_percent >= 100) and private.is_course_manager(c.id) and private.awaiting_approval(e.id)
    order by r.ready_at nulls last;
end $$;

-- ---------- Permisos ----------
revoke all on function
  private.lesson_seconds(text, text, integer), private.classes_attended(uuid), private.assignment_passed(uuid, uuid), private.module_status(uuid),
  private.lesson_status(uuid), private.certificate_missing(uuid), private.awaiting_approval(uuid), private.check_certificate_ready(uuid),
  private.on_course_work(), private.require_open_quiz(), private.require_open_task() from public, anon, authenticated;
revoke all on function
  public.track_lesson_time(uuid, boolean), public.get_course_access(uuid), public.set_course_access(uuid, boolean), public.set_module_open(uuid, boolean, uuid),
  public.complete_teacher_enrollment(uuid, text), public.get_pending_certificates() from public, anon;
grant execute on function
  public.track_lesson_time(uuid, boolean), public.get_course_access(uuid), public.set_course_access(uuid, boolean), public.set_module_open(uuid, boolean, uuid),
  public.complete_teacher_enrollment(uuid, text), public.get_pending_certificates() to authenticated;

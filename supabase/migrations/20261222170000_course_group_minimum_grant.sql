-- El administrador puede cambiar el mínimo de estudiantes de un grupo (la política courses_admin_update ya limita quién edita).
grant update (group_min_students) on public.courses to authenticated;

-- The courses table uses column-level grants: the admin form could not save
-- the modality columns added on 2026-12-18 ("permission denied for table
-- courses"). RLS still limits insert/update to admins (courses_admin_*).
grant insert (
  offers_recorded, price_recorded, note_recorded, list_price_recorded, points_recorded,
  offers_private, price_private, note_private, list_price_private, points_private,
  offers_group, price_group, note_group, list_price_group, points_group,
  recommended_modality
), update (
  offers_recorded, price_recorded, note_recorded, list_price_recorded, points_recorded,
  offers_private, price_private, note_private, list_price_private, points_private,
  offers_group, price_group, note_group, list_price_group, points_group,
  recommended_modality
) on public.courses to authenticated;

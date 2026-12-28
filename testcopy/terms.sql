-- Test copy only. Test Player and the boss said yes to the new terms, Mossy Rook to the ones before, Penny to the first.
UPDATE public.profiles SET tos_version = '2026-12-28', privacy_version = '2026-12-28';
UPDATE public.profiles SET tos_version = '2026-12-25', privacy_version = '2026-12-25' WHERE id = '00000000-0000-4000-8000-000000000002';
UPDATE public.profiles SET tos_version = '2026-06-19', privacy_version = '2026-06-19' WHERE id = '00000000-0000-4000-8000-000000000003';
INSERT INTO public.reports (reporter_id, target_type, target_id, reason) VALUES
  ('00000000-0000-4000-8000-000000000004', 'game', '0eab256d-d830-497d-89c4-a2fecdca160e', 'Copies someone''s work. This is my cousin''s game from another site.');

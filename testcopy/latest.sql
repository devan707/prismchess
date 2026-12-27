-- Test copy only: a comment, a new piece and a topic as the three newest things, so Home's Latest shows one of each.
UPDATE public.game_comments SET created_at = now() - interval '2 days' WHERE piece_id IS NOT NULL OR game_id = '00000000-0000-4000-8000-00000000e001';
UPDATE public.game_comments SET created_at = now() - interval '6 minutes' WHERE builtin_id = 'menagerie-8';
UPDATE public.custom_pieces SET created_at = now() - interval '20 minutes' WHERE slug = 'heron-a7moh';
DELETE FROM testcopy.changes;

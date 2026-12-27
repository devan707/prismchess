-- Test copy only: a shared game where a great move is waiting, and three awesome moments in the feed.
INSERT INTO public.published_games (id, author_id, slug, name, description, design, created_at) VALUES
  ('00000000-0000-4000-8000-00000000e0aa', '00000000-0000-4000-8000-000000000002', 'pawn-and-queen', 'Pawn and Queen', 'A short made-up game.', (:'moments'::jsonb)->'game', now() - interval '5 days');
INSERT INTO public.forum_topics (id, author_id, title, body, created_at, last_activity_at, shared_position, shared_builtin_id)
  SELECT ('00000000-0000-4000-8000-00000000f20' || n)::uuid, ('00000000-0000-4000-8000-00000000000' || (2 + n))::uuid, p->>'title',
    (ARRAY['I didn''t see it either until it was right there.', '', 'My brother is still quiet about it.'])[n],
    now() - n * interval '4 minutes', now() - n * interval '4 minutes', jsonb_build_object('meta', p->'meta', 'design', p->'design', 'moves', p->'moves'), p->>'id'
  FROM jsonb_array_elements((:'moments'::jsonb)->'posts') WITH ORDINALITY x(p, n);
DELETE FROM testcopy.changes;

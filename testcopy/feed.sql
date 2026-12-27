-- Test copy only: made-up posts for the Community feed, with a board to solve, answers under answers, and reactions.
CREATE TEMP TABLE played AS SELECT key AS id, value AS g FROM jsonb_each(:'finished'::jsonb);
INSERT INTO public.solo_games (user_id, design_name, design, difficulty, human_color, result, result_reason, moves, ply_count, ended_at)
  SELECT u.id, g->>'name', g->'design', 'easy', 'b', g->>'winner', 'checkmate', g->'moves', jsonb_array_length(g->'moves'), now() - interval '3 hours'
  FROM played, (VALUES ('00000000-0000-4000-8000-000000000001'::uuid), ('00000000-0000-4000-8000-000000000002')) u(id);

INSERT INTO public.forum_topics (id, author_id, title, body, created_at, last_activity_at, shared_position)
  SELECT '00000000-0000-4000-8000-00000000f101', '00000000-0000-4000-8000-000000000005', 'Black to move. One move ends it.', 'From a game I played last night. Try it before you read the replies.', now() - interval '3 hours', now() - interval '3 hours',
    jsonb_build_object('meta', jsonb_build_object('name', g->>'name', 'rows', g->'design'->'rows', 'cols', g->'design'->'cols', 'puzzle', true), 'design', g->'design',
      'moves', (SELECT jsonb_agg(m ORDER BY n) FROM jsonb_array_elements(g->'moves') WITH ORDINALITY x(m, n) WHERE n <= (g->>'at')::int))
  FROM played WHERE id = 'menagerie-8';
INSERT INTO public.forum_topics (id, author_id, title, body, created_at, last_activity_at, shared_piece_id)
  SELECT '00000000-0000-4000-8000-00000000f102', '00000000-0000-4000-8000-000000000007', 'Is this piece too strong?', 'I lost to two of them yesterday and I still don''t know what to do about it.', now() - interval '7 hours', now() - interval '7 hours', id FROM public.custom_pieces WHERE slug = 'ferret-xzn9f';
INSERT INTO public.forum_topics (id, author_id, title, body, created_at, last_activity_at, shared_builtin_id) VALUES
  ('00000000-0000-4000-8000-00000000f103', '00000000-0000-4000-8000-000000000008', 'Knights first, or pawns first?', '', now() - interval '1 day', now() - interval '1 day', 'knights-5');

INSERT INTO public.forum_replies (id, topic_id, author_id, body, under, created_at) VALUES
  ('00000000-0000-4000-8000-0000000fe001', '00000000-0000-4000-8000-00000000f101', '00000000-0000-4000-8000-000000000003', 'I went for the biggest piece first and the king just walked away.', '{}', now() - interval '2 hours'),
  ('00000000-0000-4000-8000-0000000fe004', '00000000-0000-4000-8000-00000000f101', '00000000-0000-4000-8000-000000000007', 'Took me four tries. Post another one?', '{}', now() - interval '40 minutes');
INSERT INTO public.forum_replies (id, topic_id, author_id, body, under, created_at) VALUES
  ('00000000-0000-4000-8000-0000000fe002', '00000000-0000-4000-8000-00000000f101', '00000000-0000-4000-8000-000000000005', 'Good try. Look at which squares he can still reach.', '{00000000-0000-4000-8000-0000000fe001}', now() - interval '110 minutes');
INSERT INTO public.forum_replies (id, topic_id, author_id, body, under, created_at) VALUES
  ('00000000-0000-4000-8000-0000000fe003', '00000000-0000-4000-8000-00000000f101', '00000000-0000-4000-8000-000000000003', 'Got it. I always forget that one.', '{00000000-0000-4000-8000-0000000fe002}', now() - interval '1 hour'),
  ('00000000-0000-4000-8000-0000000fe005', '00000000-0000-4000-8000-00000000f101', '00000000-0000-4000-8000-000000000005', 'Tomorrow.', '{00000000-0000-4000-8000-0000000fe004}', now() - interval '25 minutes');
UPDATE public.forum_topics t SET last_activity_at = (SELECT max(created_at) FROM public.forum_replies r WHERE r.topic_id = t.id) WHERE id = '00000000-0000-4000-8000-00000000f101';
INSERT INTO public.forum_reactions (topic_id, user_id, code)
  SELECT '00000000-0000-4000-8000-00000000f101', ('00000000-0000-4000-8000-00000000000' || n)::uuid, c FROM (VALUES (2, 'clap'), (3, 'clap'), (4, 'think'), (6, 'think'), (7, 'think'), (8, 'fire')) x(n, c);
INSERT INTO public.forum_reactions (reply_id, user_id, code) VALUES ('00000000-0000-4000-8000-0000000fe002', '00000000-0000-4000-8000-000000000003', 'think'), ('00000000-0000-4000-8000-0000000fe003', '00000000-0000-4000-8000-000000000005', 'clap');
INSERT INTO public.forum_likes (user_id, target_type, target_id) SELECT ('00000000-0000-4000-8000-00000000000' || n)::uuid, 'topic', '00000000-0000-4000-8000-00000000f101' FROM generate_series(2, 7) n;
UPDATE public.forum_topics t SET like_count = (SELECT count(*) FROM public.forum_likes WHERE target_id = t.id) WHERE id = '00000000-0000-4000-8000-00000000f101';
DELETE FROM testcopy.changes;

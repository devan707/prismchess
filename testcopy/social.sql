-- Test copy only: made-up hearts, comments, plays and shared games, to see how full cards look.
UPDATE public.profiles SET display_name = 'Bartholomew Featherstonehaugh the Fourth' WHERE id = '00000000-0000-4000-8000-000000000006';

-- The Christmas game, by Mossy Rook, with its own cover.
INSERT INTO public.published_games (id, author_id, slug, name, description, design, cover_url, is_featured, created_at) VALUES
  ('00000000-0000-4000-8000-00000000e00c', '00000000-0000-4000-8000-000000000002', 'the-knight-before-christmas-test', 'The Knight Before Christmas', 'Santa against Krampus, with snowmen for pawns.', :'xmas'::jsonb, '/test-covers/knight-before-christmas.jpg', false, now() - interval '2 days');
INSERT INTO public.published_games (id, author_id, slug, name, description, design, created_at)
  SELECT ('00000000-0000-4000-8000-00000000e1' || lpad(n::text, 2, '0'))::uuid, ('00000000-0000-4000-8000-00000000000' || (3 + n % 6))::uuid, 'made-up-' || n,
    (ARRAY['Pawnstorm','Quiet Corners','Two Bishops and a Very Long Argument About Diagonals','Moonlit Rooks','Hop','Knight School','The Last Castle'])[n], 'A made-up game.', design, now() - n * interval '1 day'
  FROM public.published_games, generate_series(1, 7) n WHERE slug = 'comet-clash-sn9c3';

DO $$
DECLARE
  xmas uuid := '00000000-0000-4000-8000-00000000e00c'; top uuid; n int; i int; who uuid;
  said text[] := ARRAY['The snowmen are the best pawns yet.', 'I lost my Santa in nine moves. Is there a trick to the opening?', 'Krampus should be scarier!', 'Played this with my dad all morning. He wants a rematch.',
    'The reindeer jump took me a while to see. Once you get it, it is a great piece.', 'Merry Christmas from Oregon', 'Could you make one for New Year?', 'My cat walked over the tablet and still won.',
    'What I like most is that the sides feel different. Santa is slow and safe, and Krampus can run in from anywhere, so you have to choose early whether to sit behind the snowmen or go and get him. I have tried both and I still cannot say which one is right. The best game I had went on for sixty moves and came down to one candy cane against two trees.'];
  back text[] := ARRAY['Same here!', 'Move the horse out first, then the tree.', 'Thank you. That made my day.', 'I think so too.', 'Try it as Krampus.'];
BEGIN
  FOR n IN 1..42 LOOP
    who := ('00000000-0000-4000-8000-00000000000' || (3 + n % 6))::uuid;
    INSERT INTO public.game_comments (game_id, author_id, body, created_at) VALUES (xmas, who, said[1 + n % 9], now() - n * interval '47 minutes') RETURNING id INTO top;
    FOR i IN 1..(CASE n WHEN 1 THEN 1 WHEN 2 THEN 9 WHEN 5 THEN 3 ELSE 0 END) LOOP
      INSERT INTO public.game_comments (game_id, author_id, parent_id, body, created_at)
        VALUES (xmas, CASE i % 3 WHEN 1 THEN '00000000-0000-4000-8000-000000000002'::uuid ELSE ('00000000-0000-4000-8000-00000000000' || (3 + (n + i) % 6))::uuid END, top, back[1 + i % 5], now() - n * interval '47 minutes' + i * interval '3 minutes');
    END LOOP;
    UPDATE public.game_comments SET like_count = (n * 7) % 19 WHERE id = top;
  END LOOP;
  UPDATE public.published_games SET like_count = 1284, play_count = 12873 WHERE id = xmas;
  UPDATE public.published_games SET is_featured = true, play_count = 3 WHERE slug = 'castle-siege-jqopj';
  UPDATE public.published_games SET like_count = 3, play_count = 41 WHERE slug = 'comet-clash-sn9c3';
  UPDATE public.published_games SET like_count = 999, play_count = 1000 WHERE slug = 'made-up-3';
END $$;
INSERT INTO public.game_comments (piece_id, author_id, body) SELECT id, '00000000-0000-4000-8000-000000000005', 'Two of these next to each other are hard to stop.' FROM public.custom_pieces WHERE slug = 'ferret-xzn9f';
INSERT INTO public.game_comments (builtin_id, author_id, body) VALUES ('menagerie-8', '00000000-0000-4000-8000-000000000007', 'The Regent wins me more games than the queen does.');
UPDATE public.builtin_games SET play_count = 214 WHERE id = 'menagerie-8';
INSERT INTO public.builtin_likes (builtin_id, user_id) VALUES ('menagerie-8', '00000000-0000-4000-8000-000000000005'), ('menagerie-8', '00000000-0000-4000-8000-000000000007');
-- Penny turned comments off on her own game.
UPDATE public.published_games SET comments_off = true WHERE slug = 'tiny-lanterns-1b5ts';
-- A shared game in the forum.
UPDATE public.forum_topics SET shared_game_id = '00000000-0000-4000-8000-00000000e00c' WHERE id = '00000000-0000-4000-8000-00000000f001';
UPDATE public.forum_replies SET shared_builtin_id = 'menagerie-8' WHERE topic_id = '00000000-0000-4000-8000-00000000f002';
-- Test Player already liked two things.
INSERT INTO public.game_likes (game_id, user_id) VALUES ('00000000-0000-4000-8000-00000000e00c', '00000000-0000-4000-8000-000000000001') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes (piece_id, user_id) SELECT id, '00000000-0000-4000-8000-000000000001' FROM public.custom_pieces WHERE slug = 'comet-7mncn' ON CONFLICT DO NOTHING;
DELETE FROM testcopy.changes;
-- Castle Siege: one game under way and one finished from before the change, then the change itself.
INSERT INTO public.matches (host_id, guest_id, design, design_name, time_control, visibility, host_color, turn, status, started_at, last_clock_update_at, ready_w, ready_b, white_time_ms, black_time_ms, result, result_reason, finished_at)
  SELECT '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', design, 'Castle Siege', '10min', 'link', 'w', 'w', s, now() - interval '1 day', NULL, true, true, 600000, 600000,
         CASE s WHEN 'finished' THEN 'w' END, CASE s WHEN 'finished' THEN 'resign' END, CASE s WHEN 'finished' THEN now() - interval '20 hours' END
  FROM public.published_games, unnest(ARRAY['active', 'finished']) s WHERE slug = 'castle-siege-jqopj';
UPDATE public.published_games SET design = jsonb_set(design, '{reserves,b}', '{"X": 3}') WHERE slug = 'castle-siege-jqopj' AND design->'reserves' = '{"b": {}, "w": {"X": 3}}';
-- Ratings on the Christmas game, so its score shows, and one private note for its maker.
INSERT INTO public.game_ratings (game_id, user_id, prisms) SELECT '00000000-0000-4000-8000-00000000e00c', ('00000000-0000-4000-8000-00000000000' || n)::uuid, CASE n WHEN 4 THEN 4 ELSE 5 END FROM unnest(ARRAY[3,4,6,7]) n;
INSERT INTO public.game_ratings (game_id, user_id, prisms, why, note) VALUES ('00000000-0000-4000-8000-00000000e00c', '00000000-0000-4000-8000-000000000008', 2, 'unclear', 'I never found out what the candy canes do.');

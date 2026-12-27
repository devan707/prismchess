-- Test copy only: numbers on the cards, small and large, and games on both sides of five ratings.
UPDATE public.published_games SET rating_count = 1312, rating_sum = 6035 WHERE id = '00000000-0000-4000-8000-00000000e00c';
UPDATE public.published_games SET rating_count = 212, rating_sum = 890, comment_count = 1240 WHERE slug = 'made-up-3';
UPDATE public.published_games SET rating_count = 9, rating_sum = 40 WHERE slug = 'castle-siege-jqopj';
UPDATE public.published_games SET rating_count = 4, rating_sum = 20 WHERE slug = 'made-up-2';
INSERT INTO public.game_ratings (builtin_id, user_id, prisms)
  SELECT g, ('00000000-0000-4000-8000-00000000000' || n)::uuid, 3 + n % 3 FROM unnest(ARRAY['menagerie-8', 'dungeon-raid']) g, unnest(ARRAY[2,3,4,5,6,7]) n;
-- Four ratings: one more and its score shows.
INSERT INTO public.game_ratings (builtin_id, user_id, prisms)
  SELECT 'house-of-mirrors-8', ('00000000-0000-4000-8000-00000000000' || n)::uuid, 5 FROM unnest(ARRAY[2,3,4,5]) n;
DELETE FROM testcopy.changes;

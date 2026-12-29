-- Shards for every badge and every new level, also for the ones a player has already. Each comes once:
-- shard_packs keeps one line for each player and thing.
-- Only adds things, so it can run before the code that uses it. The numbers are the same as in
-- src/lib/shards.ts. A test keeps them alike.

-- Whether the server has played one of their games again and it was a real one. Until then, badges that go by
-- the word of their own device bring no shards. The badges themselves don't wait for it. Only for the server.
-- Everybody who is here already counts as checked: nobody made up a win for shards that weren't there yet.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'player_levels' AND column_name = 'played') THEN
    ALTER TABLE public.player_levels ADD COLUMN played boolean NOT NULL DEFAULT false;
    UPDATE public.player_levels SET played = true WHERE NOT played;
  END IF;
END $$;

-- The same as in 20261229200000_gifts_and_fixes.sql, with packs for the other badges and for levels. Those are
-- a present from us too, so they don't come out of the community chest.
CREATE OR REPLACE FUNCTION public.open_chest(_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  c public.chests;
  won integer;
  raid integer;
  got integer;
  -- These go by games against the computer, which the player's own device writes down.
  own_word text[] := ARRAY['first-game', 'first-win', 'ten-wins', 'fifty-wins', 'long-win-streak', 'checkmate-with-a-pawn', 'beat-hard-computer',
    'tried-every-set', 'quick-mate', 'long-haul', 'stalemate'];
  seen boolean := COALESCE((SELECT l.played FROM public.player_levels l WHERE l.user_id = _user), false);
BEGIN
  INSERT INTO public.chests (user_id, filled_on) VALUES (_user, today) ON CONFLICT DO NOTHING;
  IF FOUND THEN
    -- The free drawings they had left are worth what a drawing costs.
    INSERT INTO public.shard_packs (user_id, what, shards)
      SELECT _user, 'credits', a.credits * 80 FROM public.ai_credits a WHERE a.user_id = _user AND a.credits > 0
      ON CONFLICT DO NOTHING;
    UPDATE public.chests SET extra = COALESCE((SELECT p.shards FROM public.shard_packs p WHERE p.user_id = _user AND p.what = 'credits'), 0) WHERE user_id = _user;
    UPDATE public.ai_credits SET credits = 0 WHERE user_id = _user;
  END IF;
  SELECT * INTO c FROM public.chests WHERE user_id = _user FOR UPDATE;

  IF c.filled_on < today THEN
    -- When the community chest runs low, everybody's refill is the same small one.
    c.owed := GREATEST((CASE WHEN public.community_shards() < 2000 THEN LEAST(c.size, 100) ELSE c.size END) - c.daily, 0);
    c.filled_on := today;
  END IF;
  IF c.owed > 0 THEN
    got := public.take_community_shards(c.owed);
    c.daily := c.daily + got;
    c.owed := c.owed - got;
  END IF;

  WITH packs AS (
    INSERT INTO public.shard_packs (user_id, what, shards)
      -- Every badge brings some. The ones that bring more than usual are named here.
      SELECT _user, b.badge, COALESCE(r.shards, 25) FROM public.player_badges b
        LEFT JOIN (VALUES ('dungeon-raid-easy', 100), ('dungeon-raid-normal', 150), ('dungeon-raid-hard', 250), ('dungeon-raid-impossible', 500),
          ('early-adopter', 100)) AS r (badge, shards) ON r.badge = b.badge
       WHERE b.user_id = _user AND (seen OR NOT b.badge = ANY (own_word))
      -- 50 for level 2, and 50 more for each one after. A level is never lost, so it can't be reached twice.
      UNION ALL SELECT _user, 'level:' || n, 50 * (n - 1) FROM public.player_levels l, generate_series(2, l.level) AS n WHERE l.user_id = _user
      UNION ALL SELECT _user, 'wizard-share', 100 WHERE
           EXISTS (SELECT 1 FROM public.custom_pieces p WHERE p.author_id = _user AND 'wizard' = ANY (p.made_with) AND p.visibility = 'public' AND NOT p.is_hidden)
        OR EXISTS (SELECT 1 FROM public.published_games g WHERE g.author_id = _user AND 'wizard' = ANY (g.made_with) AND NOT g.is_hidden)
      UNION ALL SELECT _user, 'friend-joined', 100 FROM public.friends_brought f WHERE f.friend = _user AND f.played_at IS NOT NULL
      UNION ALL SELECT _user, 'friend:' || f.friend, 100 FROM public.friends_brought f WHERE f.brought_by = _user AND f.counts
      ON CONFLICT DO NOTHING RETURNING shard_packs.what, shard_packs.shards
  ) SELECT COALESCE(sum(packs.shards), 0), COALESCE(sum(packs.shards) FILTER (WHERE packs.what LIKE 'dungeon-raid-%'), 0) INTO won, raid FROM packs;
  IF won > 0 THEN
    PERFORM public.take_community_shards(raid);
    c.extra := c.extra + won;
  END IF;

  UPDATE public.chests SET daily = c.daily, extra = c.extra, filled_on = c.filled_on, owed = c.owed WHERE user_id = _user;
  RETURN jsonb_build_object('daily', c.daily, 'size', c.size, 'extra', c.extra, 'community', public.community_shards(), 'filled', COALESCE(got, 0),
    'to_share', NOT EXISTS (SELECT 1 FROM public.shard_packs p WHERE p.user_id = _user AND p.what = 'wizard-share'),
    'won', COALESCE((SELECT jsonb_agg(jsonb_build_object('what', p.what, 'shards', p.shards) ORDER BY p.created_at, p.shards) FROM public.shard_packs p WHERE p.user_id = _user AND NOT p.told), '[]'));
END $$;
REVOKE ALL ON FUNCTION public.open_chest(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_chest(uuid) TO service_role;

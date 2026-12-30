-- Every chest fills to its limit each day. When the community chest is low, everybody gets up to 100, or an equal
-- part of what's left until Monday when that's less, until it's back above a second line. Gifts and Monday both do that.
-- Can run twice. Needs 20261230021000_giving_slider.sql, and replaces its community_shards and move_given_shards, and
-- open_chest from 20261229230000_free_shards.sql.
-- To move the lines: UPDATE public.community_chest SET low_at = 2500, enough_at = 4000 WHERE one;
ALTER TABLE public.community_chest
  ADD COLUMN IF NOT EXISTS low_at integer NOT NULL DEFAULT 2500,
  ADD COLUMN IF NOT EXISTS enough_at integer NOT NULL DEFAULT 4000,
  ADD COLUMN IF NOT EXISTS low boolean NOT NULL DEFAULT false;
ALTER TABLE public.community_chest DROP CONSTRAINT IF EXISTS community_chest_lines;
-- Monday's 10,000 always ends it.
ALTER TABLE public.community_chest ADD CONSTRAINT community_chest_lines CHECK (0 <= low_at AND low_at <= enough_at AND enough_at <= 10000);
-- They had their part of a low community chest today.
ALTER TABLE public.chests ADD COLUMN IF NOT EXISTS had_part boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS chests_filled_on ON public.chests (filled_on);

-- We fill it up to 10,000 every Monday. What players gave on top of that stays, and then we add nothing. So it no
-- longer matters which shards were given.
CREATE OR REPLACE FUNCTION public.community_shards()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  monday date := date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles')::date;
  n integer;
BEGIN
  UPDATE public.community_chest SET shards = GREATEST(shards, 10000), filled_for = monday
    WHERE filled_for IS NULL OR filled_for < monday;
  SELECT shards INTO n FROM public.community_chest;
  RETURN n;
END $$;
CREATE OR REPLACE FUNCTION public.move_given_shards(_shards integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  PERFORM public.community_shards();
  IF _shards < 0 THEN RETURN public.take_community_shards(-_shards); END IF;
  UPDATE public.community_chest SET shards = shards + _shards WHERE one;
  RETURN _shards;
END $$;
DROP TRIGGER IF EXISTS gifts_go_last ON public.community_chest;
DROP FUNCTION IF EXISTS public.gifts_go_last();
ALTER TABLE public.community_chest DROP COLUMN IF EXISTS from_gifts;

-- Two lines, so that it doesn't go back and forth with every gift.
CREATE OR REPLACE FUNCTION public.community_low()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer := public.community_shards(); is_low boolean;
BEGIN
  UPDATE public.community_chest SET low = NOT low WHERE one AND low <> (n < CASE WHEN low THEN enough_at ELSE low_at END);
  SELECT low INTO is_low FROM public.community_chest;
  RETURN is_low;
END $$;

-- What's left, split evenly over the days until Monday and everybody who's likely to come: those who opened their chest
-- yesterday or today. Who had theirs today isn't counted for today again.
CREATE OR REPLACE FUNCTION public.part_when_low()
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  days integer := 8 - EXTRACT(isodow FROM today)::integer;
  people integer;
  had integer;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE filled_on = today) INTO people, had FROM public.chests WHERE filled_on >= today - 1;
  RETURN (SELECT LEAST(100, GREATEST(shards / GREATEST(GREATEST(people, had + 1) * days - had, 1), 1)) FROM public.community_chest);
END $$;

CREATE OR REPLACE FUNCTION public.open_chest(_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  c public.chests;
  won integer;
  raid integer;
  got integer;
  want integer;
  is_low boolean := public.community_low();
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
    c.owed := GREATEST(c.size - c.daily, 0);
    c.had_part := false;
    c.filled_on := today;
  END IF;
  -- What's still missing to a full chest comes later the same day, once the community chest isn't low any more.
  -- While it is, a part comes once a day.
  IF c.owed > 0 AND NOT (is_low AND c.had_part) THEN
    -- A chest that got smaller today, because a gift went back, doesn't fill past its size.
    want := LEAST(c.owed, GREATEST(c.size - c.daily, 0));
    IF is_low THEN want := LEAST(want, GREATEST(100 - c.daily, 0), public.part_when_low()); END IF;
    got := public.take_community_shards(want);
    c.daily := c.daily + got;
    c.owed := c.owed - got;
    -- An empty community chest had none to give, so that wasn't their part yet.
    c.had_part := is_low AND (got > 0 OR want = 0);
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

  UPDATE public.chests SET daily = c.daily, extra = c.extra, filled_on = c.filled_on, owed = c.owed, had_part = c.had_part WHERE user_id = _user;
  RETURN jsonb_build_object('daily', c.daily, 'size', c.size, 'extra', c.extra, 'community', public.community_shards(), 'filled', COALESCE(got, 0), 'low', public.community_low(),
    'to_share', NOT EXISTS (SELECT 1 FROM public.shard_packs p WHERE p.user_id = _user AND p.what = 'wizard-share'),
    'won', COALESCE((SELECT jsonb_agg(jsonb_build_object('what', p.what, 'shards', p.shards) ORDER BY p.created_at, p.shards) FROM public.shard_packs p WHERE p.user_id = _user AND NOT p.told), '[]'));
END $$;
REVOKE ALL ON FUNCTION public.open_chest(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_chest(uuid) TO service_role;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['community_low()', 'part_when_low()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

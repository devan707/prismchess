-- New prices, and a free chest of 50 a day. The numbers are the same as in src/lib/shards.ts. A test keeps them alike.
-- Can run before the code that uses it, and twice.

-- ── An ask of the Wizard ─────────────────────────────────────────────────
-- An ask can take more than a drawing now, so it's told apart by this and not by what it took.
ALTER TABLE public.paid_drawings ADD COLUMN IF NOT EXISTS is_ask boolean NOT NULL DEFAULT false;

-- Pays for an ask. For a game it's not known yet how many new pieces he'll make, at `_each` shards. So it takes enough
-- for as many as they can pay for, `_most` at most, and says how many that is ('room'). What he doesn't use goes back
-- with settle_ask_shards once he has answered.
CREATE OR REPLACE FUNCTION public.pay_ask_shards(_user uuid, _id uuid, _shards integer, _each integer DEFAULT 0, _most integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  chest jsonb;
  filled integer := 0;
  room integer := 0;
BEGIN
  IF _each < 0 OR _most < 0 THEN RAISE EXCEPTION 'nothing to spend'; END IF;
  IF _each > 0 AND _most > 0 THEN
    -- Nobody else can take from their chest until this is done.
    chest := public.open_chest(_user);
    filled := (chest->>'filled')::integer;
    room := LEAST(_most, GREATEST((chest->>'daily')::integer + (chest->>'extra')::integer - _shards, 0) / _each);
  END IF;
  chest := public.pay_drawing_shards(_user, _id, _shards + room * _each);
  UPDATE public.paid_drawings SET is_ask = true WHERE id = _id AND user_id = _user;
  RETURN chest || jsonb_build_object('room', room, 'filled', GREATEST(filled, (chest->>'filled')::integer));
END $$;

-- He has answered, and this is what it costs. The rest goes back. A second time gives nothing more.
CREATE OR REPLACE FUNCTION public.settle_ask_shards(_user uuid, _id uuid, _price integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE has integer;
BEGIN
  IF _price IS NULL OR _price <= 0 THEN RAISE EXCEPTION 'nothing to keep'; END IF;
  SELECT daily + extra INTO has FROM public.paid_drawings WHERE id = _id AND user_id = _user AND is_ask FOR UPDATE;
  IF NOT FOUND OR has <= _price THEN RETURN public.open_chest(_user) || '{"back": 0}'; END IF;
  RETURN public.return_drawing_shards(_user, _id, has - _price);
END $$;

-- The same as in 20261230040000_free_redraw.sql, but it goes by the mark. Asks from before took 4 at most and have none,
-- and a visitor's took nothing of theirs.
CREATE OR REPLACE FUNCTION public.take_free_fix(_user uuid, _id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.paid_drawings SET fixes = fixes + 1, user_id = _user
    WHERE id = _id AND (user_id = _user OR user_id IS NULL) AND fixes < 2 AND created_at > now() - interval '1 day'
      AND NOT redraw AND (is_ask OR daily + extra <= 4);
  RETURN FOUND;
END $$;

-- ── The free chest ───────────────────────────────────────────────────────
-- 50 a day. The ones that came with a gift hold as much as before.
ALTER TABLE public.chests DROP CONSTRAINT IF EXISTS chests_size_check;
ALTER TABLE public.chests ADD CONSTRAINT chests_size_check CHECK (size >= 50);
ALTER TABLE public.chests ALTER COLUMN size SET DEFAULT 50, ALTER COLUMN daily SET DEFAULT 50;
-- Only what fills up every day gets less. Bonus shards stay as they are.
UPDATE public.chests SET size = 50, daily = LEAST(daily, 50), owed = LEAST(owed, 50) WHERE size = 100;

CREATE OR REPLACE FUNCTION public.chest_size(_cents bigint)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN _cents >= 5000 THEN 500 WHEN _cents >= 2500 THEN 250 WHEN _cents >= 1500 THEN 150 ELSE 50 END
$$;

-- When the community chest is low, everybody still gets the same: up to a free chest full. The same two functions as
-- in 20261230030000_share_when_low.sql, with 50 in place of 100.
CREATE OR REPLACE FUNCTION public.part_when_low()
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  days integer := 8 - EXTRACT(isodow FROM today)::integer;
  people integer;
  had integer;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE filled_on = today) INTO people, had FROM public.chests WHERE filled_on >= today - 1;
  RETURN (SELECT LEAST(50, GREATEST(shards / GREATEST(GREATEST(people, had + 1) * days - had, 1), 1)) FROM public.community_chest);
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
    IF is_low THEN want := LEAST(want, GREATEST(50 - c.daily, 0), public.part_when_low()); END IF;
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

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['pay_ask_shards(uuid, uuid, integer, integer, integer)', 'settle_ask_shards(uuid, uuid, integer)', 'take_free_fix(uuid, uuid)', 'chest_size(bigint)', 'part_when_low()', 'open_chest(uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

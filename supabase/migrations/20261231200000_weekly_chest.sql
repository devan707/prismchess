-- A chest fills up to the top once a week, on its own day: 7 days after a player first uses some of a full one. The free
-- one holds 100. Whoever gave money gets theirs filled right away, as before. They're told when it's full again.
-- The numbers are the same as in src/lib/shards.ts and src/lib/gifts.ts. A test keeps them alike.
-- Can run before the code that uses it, and twice. Needs 20261231140000_shard_prices.sql, and replaces its chest_size,
-- open_chest and part_when_low from 20261230030000_share_when_low.sql, and spend_shards and chest_told from
-- 20261228220000_shards.sql.

-- ── What a chest holds, and when it's full again ─────────────────────────
ALTER TABLE public.chests DROP CONSTRAINT IF EXISTS chests_size_check;
CREATE OR REPLACE FUNCTION public.chest_size(_cents bigint)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN _cents >= 5000 THEN 500 WHEN _cents >= 2500 THEN 250 WHEN _cents >= 1500 THEN 150 ELSE 100 END
$$;

DO $$ BEGIN
  -- Only the first time: every chest starts full, at its new size. That's on us and not on the community chest.
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'chests' AND column_name = 'fills_at') THEN
    -- When it fills up again. Null while it's full: then no time is running. In the past while it waits for the community chest.
    ALTER TABLE public.chests ADD COLUMN fills_at timestamptz;
    -- What came in and wasn't shown to them yet.
    ALTER TABLE public.chests ADD COLUMN came integer NOT NULL DEFAULT 0 CHECK (came >= 0);
    UPDATE public.chests SET size = GREATEST(size, 100), daily = GREATEST(daily, size, 100), owed = 0, had_part = false WHERE true;
  END IF;
END $$;
ALTER TABLE public.chests ADD CONSTRAINT chests_size_check CHECK (size >= 100);
ALTER TABLE public.chests ALTER COLUMN size SET DEFAULT 100, ALTER COLUMN daily SET DEFAULT 100;
-- filled_on is the last day it filled up now, and nothing goes by it. owed isn't used any more and stays 0.
ALTER TABLE public.chests ALTER COLUMN filled_on SET DEFAULT (now() AT TIME ZONE 'America/Los_Angeles')::date;
DROP INDEX IF EXISTS public.chests_filled_on;
CREATE INDEX IF NOT EXISTS chests_fills_at ON public.chests (fills_at) WHERE fills_at IS NOT NULL;

-- The week starts when a full chest isn't full any more, and stops when it is, whatever did it: something they made,
-- shards that came back, a gift, or a gift that went back. In one place, so that no function can forget it.
CREATE OR REPLACE FUNCTION public.chest_week()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF NEW.daily >= NEW.size THEN NEW.fills_at := NULL; NEW.had_part := false;
  ELSE NEW.fills_at := COALESCE(NEW.fills_at, now() + interval '7 days'); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS chest_week ON public.chests;
CREATE TRIGGER chest_week BEFORE INSERT OR UPDATE ON public.chests FOR EACH ROW EXECUTE FUNCTION public.chest_week();

-- ── Filling it ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.next_monday()
RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT (date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles') + interval '7 days') AT TIME ZONE 'America/Los_Angeles'
$$;

-- When the community chest is low: what's left, split evenly between everybody whose chest is due before it's filled up
-- on Monday and who had no part yet. Who uses their first shards now is due after that, so nobody new can join them.
CREATE OR REPLACE FUNCTION public.part_when_low()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT LEAST(100, GREATEST(shards / GREATEST((SELECT count(*) FROM public.chests WHERE fills_at < public.next_monday() AND NOT had_part), 1), 1))::integer
    FROM public.community_chest
$$;

-- Fills a chest whose week is over, and answers with how many shards came in. When the community chest is low, a part comes
-- now, up to a free chest full, and the rest as soon as it isn't low any more. That's on Monday at the latest.
CREATE OR REPLACE FUNCTION public.fill_chest(_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  c public.chests;
  is_low boolean;
  want integer;
  got integer;
BEGIN
  SELECT * INTO c FROM public.chests WHERE user_id = _user FOR UPDATE;
  IF NOT FOUND OR c.fills_at IS NULL OR c.fills_at > now() THEN RETURN 0; END IF;
  is_low := public.community_low();
  IF is_low AND c.had_part THEN RETURN 0; END IF;
  want := c.size - c.daily;
  IF is_low THEN want := LEAST(want, GREATEST(100 - c.daily, 0), public.part_when_low()); END IF;
  got := public.take_community_shards(want);
  -- An empty community chest had none to give, so that wasn't their part yet.
  UPDATE public.chests SET daily = daily + got, came = came + got, had_part = is_low AND (got > 0 OR want = 0),
    filled_on = (now() AT TIME ZONE 'America/Los_Angeles')::date WHERE user_id = _user;
  RETURN got;
END $$;

-- The server's five minute round: fills every chest whose week is over, also of players who aren't here, and puts one line
-- in the bell of each who has a full one again. Answers with who, for their phones. A chest that's being used this very
-- moment is left for the next round, so nobody waits and two rounds at once can't fill the same one.
CREATE OR REPLACE FUNCTION public.fill_due_chests(_most integer DEFAULT 200)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  who uuid;
  holds integer;
  told jsonb := '[]';
  is_low boolean := public.community_low();
BEGIN
  FOR who IN SELECT user_id FROM public.chests WHERE fills_at <= now() AND NOT (is_low AND had_part) ORDER BY fills_at LIMIT _most FOR UPDATE SKIP LOCKED LOOP
    PERFORM public.fill_chest(who);
    SELECT size INTO holds FROM public.chests WHERE user_id = who AND fills_at IS NULL;
    CONTINUE WHEN NOT FOUND;
    -- One they never read says the same.
    UPDATE public.notifications SET read_at = now() WHERE user_id = who AND kind = 'chest_full' AND read_at IS NULL;
    INSERT INTO public.notifications (user_id, kind, title, body, link)
      VALUES (who, 'chest_full', 'Your chest is full again', holds || ' shards are ready to use.', '/create');
    told := told || jsonb_build_object('user', who, 'holds', holds);
  END LOOP;
  RETURN told;
END $$;

-- ── Opening it ───────────────────────────────────────────────────────────
-- By when it's full again, for the player: while the community chest is low that can take until Monday. Null when it's full.
CREATE OR REPLACE FUNCTION public.full_by(_user uuid)
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT CASE WHEN c.fills_at <= now() OR (k.low AND c.fills_at < public.next_monday()) THEN public.next_monday() ELSE c.fills_at END
    FROM public.chests c, public.community_chest k WHERE c.user_id = _user
$$;

-- The same as before, but it fills up by its own week.
CREATE OR REPLACE FUNCTION public.open_chest(_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  c public.chests;
  won integer;
  raid integer;
  is_low boolean;
  -- These go by games against the computer, which the player's own device writes down.
  own_word text[] := ARRAY['first-game', 'first-win', 'ten-wins', 'fifty-wins', 'long-win-streak', 'checkmate-with-a-pawn', 'beat-hard-computer',
    'tried-every-set', 'quick-mate', 'long-haul', 'stalemate'];
  seen boolean := COALESCE((SELECT l.played FROM public.player_levels l WHERE l.user_id = _user), false);
BEGIN
  INSERT INTO public.chests (user_id) VALUES (_user) ON CONFLICT DO NOTHING;
  IF FOUND THEN
    -- The free drawings they had left are worth what a drawing costs.
    INSERT INTO public.shard_packs (user_id, what, shards)
      SELECT _user, 'credits', a.credits * 80 FROM public.ai_credits a WHERE a.user_id = _user AND a.credits > 0
      ON CONFLICT DO NOTHING;
    UPDATE public.chests SET extra = COALESCE((SELECT p.shards FROM public.shard_packs p WHERE p.user_id = _user AND p.what = 'credits'), 0) WHERE user_id = _user;
    UPDATE public.ai_credits SET credits = 0 WHERE user_id = _user;
  END IF;
  PERFORM public.fill_chest(_user);
  SELECT * INTO c FROM public.chests WHERE user_id = _user FOR UPDATE;

  WITH packs AS (
    INSERT INTO public.shard_packs (user_id, what, shards)
      -- Every badge brings some. The ones that bring more than usual are named here.
      SELECT _user, b.badge, COALESCE(r.shards, 25) FROM public.player_badges b
        LEFT JOIN (VALUES ('dungeon-raid-easy', 100), ('dungeon-raid-normal', 150), ('dungeon-raid-hard', 250), ('dungeon-raid-impossible', 500),
          ('early-adopter', 100)) AS r (badge, shards) ON r.badge = b.badge
       WHERE b.user_id = _user AND (seen OR NOT b.badge = ANY (own_word))
      -- 50 for level 2, and 50 more for each one after. A level is never lost, so it can't be reached twice.
      UNION ALL SELECT _user, 'level:' || n, 50 * (n - 1) FROM public.player_levels l, generate_series(2, l.level) AS n WHERE l.user_id = _user
      UNION ALL SELECT _user, 'wizard-share', 100 WHERE c.used > 0 AND (
           EXISTS (SELECT 1 FROM public.custom_pieces p WHERE p.author_id = _user AND 'wizard' = ANY (p.made_with) AND p.visibility = 'public' AND NOT p.is_hidden)
        OR EXISTS (SELECT 1 FROM public.published_games g WHERE g.author_id = _user AND 'wizard' = ANY (g.made_with) AND NOT g.is_hidden))
      UNION ALL SELECT _user, 'friend-joined', 100 FROM public.friends_brought f WHERE f.friend = _user AND f.played_at IS NOT NULL
      UNION ALL SELECT _user, 'friend:' || f.friend, 100 FROM public.friends_brought f WHERE f.brought_by = _user AND f.counts
      ON CONFLICT DO NOTHING RETURNING shard_packs.what, shard_packs.shards
  ) SELECT COALESCE(sum(packs.shards), 0), COALESCE(sum(packs.shards) FILTER (WHERE packs.what LIKE 'dungeon-raid-%'), 0) INTO won, raid FROM packs;
  IF won > 0 THEN
    PERFORM public.take_community_shards(raid);
    UPDATE public.chests SET extra = extra + won WHERE user_id = _user RETURNING * INTO c;
  END IF;

  is_low := public.community_low();
  RETURN jsonb_build_object('daily', c.daily, 'size', c.size, 'extra', c.extra, 'community', public.community_shards(), 'filled', c.came, 'low', is_low, 'fills_at', public.full_by(_user),
    'to_share', NOT EXISTS (SELECT 1 FROM public.shard_packs p WHERE p.user_id = _user AND p.what = 'wizard-share'),
    'won', COALESCE((SELECT jsonb_agg(jsonb_build_object('what', p.what, 'shards', p.shards) ORDER BY p.created_at, p.shards) FROM public.shard_packs p WHERE p.user_id = _user AND NOT p.told), '[]'));
END $$;

-- They've been told about these, and about what filled up.
CREATE OR REPLACE FUNCTION public.chest_told(_user uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  UPDATE public.shard_packs SET told = true WHERE user_id = _user AND NOT told;
  UPDATE public.chests SET came = 0 WHERE user_id = _user AND came > 0
$$;

-- The same as before, and it says when the chest is full again, because this may be what starts its week.
CREATE OR REPLACE FUNCTION public.spend_shards(_user uuid, _shards integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  chest jsonb;
  c public.chests;
  d integer;
BEGIN
  IF _shards IS NULL OR _shards <= 0 THEN RAISE EXCEPTION 'nothing to spend'; END IF;
  chest := public.open_chest(_user);
  SELECT * INTO c FROM public.chests WHERE user_id = _user FOR UPDATE;
  IF c.daily + c.extra < _shards THEN RETURN chest || jsonb_build_object('paid', NULL); END IF;
  d := LEAST(c.daily, _shards);
  UPDATE public.chests SET daily = daily - d, extra = extra - (_shards - d), used = used + _shards WHERE user_id = _user;
  RETURN chest || jsonb_build_object('daily', c.daily - d, 'extra', c.extra - (_shards - d), 'fills_at', public.full_by(_user), 'paid', jsonb_build_object('daily', d, 'extra', _shards - d));
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['chest_size(bigint)', 'chest_week()', 'next_monday()', 'part_when_low()', 'fill_chest(uuid)', 'fill_due_chests(integer)', 'full_by(uuid)', 'open_chest(uuid)', 'chest_told(uuid)', 'spend_shards(uuid, integer)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

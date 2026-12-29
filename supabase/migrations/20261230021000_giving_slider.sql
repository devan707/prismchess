-- The slider on the give page: a gift brings one lot of shards, more for each dollar the bigger it is, and
-- the player picks how much of it is theirs and how much is everybody's. What went to everybody lights up
-- their picture, whether they paid for it or earned it. Runs after 20261230010000_giving.sql and can run twice.
-- The numbers are the same as in src/lib/gifts.ts. A test keeps them alike.

-- ── Shards from gifts stay in the community chest ────────────────────────
-- Every Monday the rest of it is filled up to 10,000. Shards that players gave come on top of that, or
-- Monday would swallow them. They're used last.
ALTER TABLE public.community_chest ADD COLUMN IF NOT EXISTS from_gifts integer NOT NULL DEFAULT 0 CHECK (from_gifts >= 0);
CREATE OR REPLACE FUNCTION public.gifts_go_last()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN NEW.from_gifts := LEAST(NEW.from_gifts, NEW.shards); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS gifts_go_last ON public.community_chest;
CREATE TRIGGER gifts_go_last BEFORE UPDATE ON public.community_chest FOR EACH ROW EXECUTE FUNCTION public.gifts_go_last();

CREATE OR REPLACE FUNCTION public.community_shards()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  monday date := date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles')::date;
  n integer;
BEGIN
  UPDATE public.community_chest SET shards = from_gifts + GREATEST(shards - from_gifts, 10000), filled_for = monday
    WHERE filled_for IS NULL OR filled_for < monday;
  SELECT shards INTO n FROM public.community_chest;
  RETURN n;
END $$;

-- Shards that a player gave go in, or come out again with a refund. Answers with how many it was.
CREATE OR REPLACE FUNCTION public.move_given_shards(_shards integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer := _shards;
BEGIN
  PERFORM public.community_shards();
  IF _shards < 0 THEN n := -public.take_community_shards(-_shards);
  ELSE UPDATE public.community_chest SET shards = shards + n WHERE one; END IF;
  UPDATE public.community_chest SET from_gifts = GREATEST(from_gifts + n, 0) WHERE one;
  RETURN abs(n);
END $$;

-- ── What a player gave to everybody ──────────────────────────────────────
-- Shards of their own that they put into the community chest. What they paid for is in public.gifts.
ALTER TABLE public.chests ADD COLUMN IF NOT EXISTS put_back integer NOT NULL DEFAULT 0 CHECK (put_back >= 0);
-- The weeks in which they gave, with money or without. Each one brings points, however much it was.
CREATE TABLE IF NOT EXISTS public.giving_weeks (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  monday date NOT NULL DEFAULT date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles')::date,
  PRIMARY KEY (user_id, monday)
);
ALTER TABLE public.giving_weeks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.giving_weeks FROM anon, authenticated;
GRANT ALL ON public.giving_weeks TO service_role;

CREATE OR REPLACE FUNCTION public.light_of(_user uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT (COALESCE((SELECT sum(round(g.shards::numeric * (g.cents - g.returned) / g.cents)) FROM public.gifts g WHERE g.user_id = _user), 0)
        + COALESCE((SELECT c.put_back FROM public.chests c WHERE c.user_id = _user), 0))::integer
$$;
-- Everybody whose picture is lit, by name, with what they gave. With real money on, tries with a test card don't count.
CREATE OR REPLACE FUNCTION public.light_keepers(_live boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('name', p.username, 'shards', x.shards)), '[]') FROM (
    SELECT n.user_id, sum(n.shards)::integer AS shards FROM (
      SELECT g.user_id, round(g.shards::numeric * (g.cents - g.returned) / g.cents) AS shards FROM public.gifts g WHERE g.user_id IS NOT NULL AND (g.live OR NOT _live)
      UNION ALL SELECT c.user_id, c.put_back FROM public.chests c WHERE c.put_back > 0
    ) n GROUP BY n.user_id HAVING sum(n.shards) >= 500 ORDER BY 2 DESC LIMIT 2000) x JOIN public.profiles p ON p.id = x.user_id
$$;
-- The Light keeper badge: from the first gift on, or once their own shards for everybody light their picture.
CREATE OR REPLACE FUNCTION public.keep_light(_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF public.given_by(_user) > 0 OR public.light_of(_user) >= 500 THEN
    INSERT INTO public.player_badges (user_id, badge) VALUES (_user, 'light-keeper') ON CONFLICT DO NOTHING;
  ELSE DELETE FROM public.player_badges WHERE user_id = _user AND badge = 'light-keeper'; END IF;
END $$;

-- ── A gift comes in ──────────────────────────────────────────────────────
-- All the shards a gift brings, before the slider splits them.
CREATE OR REPLACE FUNCTION public.gift_shards(_cents integer)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT _cents * CASE WHEN _cents >= 5000 THEN 400 WHEN _cents >= 2500 THEN 350 WHEN _cents >= 1500 THEN 300 ELSE 200 END / 100
$$;

DROP FUNCTION IF EXISTS public.take_gift(uuid, uuid, text, text, text, boolean, integer, boolean, boolean);
DROP FUNCTION IF EXISTS public.choose_bonus(uuid, uuid, boolean);
-- Counts a gift, once. False when it was in already. `_keep` is how many of a hundred shards are theirs.
CREATE OR REPLACE FUNCTION public.take_gift(_id uuid, _user uuid, _payment text, _charge text, _weekly text, _starts boolean, _cents integer, _live boolean, _show boolean, _keep integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  who uuid := (SELECT u.id FROM auth.users u WHERE u.id = _user);
  gift uuid := _id;
  holds integer;
  mine integer;
  everybodys integer;
BEGIN
  IF _keep IS NULL OR _keep NOT IN (20, 50, 80) THEN RAISE EXCEPTION 'no such split'; END IF;
  -- One gift of a player at a time, so that two at once both count toward the size of the chest.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('gift:' || COALESCE(_user::text, '')));
  IF EXISTS (SELECT 1 FROM public.gifts WHERE payment = _payment OR charge = _charge) THEN RETURN false; END IF;
  -- Every later week of a weekly gift carries the number of its first.
  IF EXISTS (SELECT 1 FROM public.gifts WHERE id = _id) THEN gift := gen_random_uuid(); END IF;
  holds := public.chest_size(public.given_by(who) + _cents);
  mine := public.gift_shards(_cents) * _keep / 100;
  everybodys := public.gift_shards(_cents) - mine;
  INSERT INTO public.gifts (id, user_id, payment, charge, weekly, starts, cents, live, show_name, shards, bonus)
    VALUES (gift, who, _payment, _charge, _weekly, _starts, _cents, _live, _show, everybodys, mine)
    ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  -- Always a player's own chest first and then the one for everybody, so two of these can't wait for each other.
  IF who IS NOT NULL THEN PERFORM public.open_chest(who); END IF;
  PERFORM public.move_given_shards(everybodys);
  IF who IS NULL THEN RETURN true; END IF;

  -- Full right away, and that doesn't come out of the community chest.
  UPDATE public.chests SET size = holds, daily = GREATEST(daily, holds), owed = 0, extra = extra + mine WHERE user_id = who;
  INSERT INTO public.shard_packs (user_id, what, shards) VALUES (who, 'gift:' || gift, mine) ON CONFLICT DO NOTHING;
  IF _live THEN INSERT INTO public.giving_weeks (user_id) VALUES (who) ON CONFLICT DO NOTHING; END IF;
  PERFORM public.keep_light(who);
  RETURN true;
END $$;

-- ── Money that goes back ─────────────────────────────────────────────────
-- A refund, or a payment they disputed: `_back` of the `_all` they paid is with them again. The same part
-- of the shards goes too, on both sides, as far as it's still there, and nobody ends up below nothing. Their
-- light goes by what's left. It says how things stand, not what changed, so it can come twice, and a dispute
-- we win puts the shards back.
CREATE OR REPLACE FUNCTION public.settle_gift(_charge text, _back bigint, _all bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  g public.gifts;
  now_back integer;
  s integer; -- shards that should be gone from the community chest, and from their own
  b integer;
  took integer;
  more integer;
  passed_on integer;
  total bigint;
BEGIN
  SELECT * INTO g FROM public.gifts WHERE charge = _charge FOR UPDATE;
  IF NOT FOUND OR _all <= 0 THEN RETURN false; END IF;
  now_back := LEAST(round(g.cents::numeric * GREATEST(_back, 0) / _all), g.cents);
  IF now_back = g.returned THEN RETURN true; END IF;
  s := round(g.shards::numeric * now_back / g.cents) - round(g.shards::numeric * g.returned / g.cents);
  b := round(g.bonus::numeric * now_back / g.cents) - round(g.bonus::numeric * g.returned / g.cents);
  UPDATE public.gifts SET returned = now_back WHERE id = g.id;
  PERFORM 1 FROM public.chests WHERE user_id = g.user_id FOR UPDATE;

  IF s > 0 THEN
    took := public.move_given_shards(-s);
    more := 0; passed_on := 0;
    IF g.user_id IS NOT NULL THEN
      SELECT LEAST(b, extra), LEAST(b - LEAST(b, extra), put_back) INTO more, passed_on FROM public.chests WHERE user_id = g.user_id;
      more := COALESCE(more, 0); passed_on := COALESCE(passed_on, 0);
      UPDATE public.chests SET extra = extra - more, put_back = put_back - passed_on WHERE user_id = g.user_id;
      -- What they passed on to everybody is in the community chest, and doesn't light their picture either.
      IF passed_on > 0 THEN more := more + public.move_given_shards(-passed_on); END IF;
    END IF;
    UPDATE public.gifts SET shards_back = shards_back + took, bonus_back = bonus_back + more WHERE id = g.id;
  ELSE
    -- Only as many come back as were taken.
    took := LEAST(-s, g.shards_back);
    more := LEAST(-b, g.bonus_back);
    PERFORM public.move_given_shards(took);
    UPDATE public.chests SET extra = extra + more WHERE user_id = g.user_id;
    UPDATE public.gifts SET shards_back = shards_back - took, bonus_back = bonus_back - more WHERE id = g.id;
  END IF;

  IF g.user_id IS NOT NULL THEN
    total := public.given_by(g.user_id);
    UPDATE public.chests SET size = public.chest_size(total), daily = LEAST(daily, public.chest_size(total)), owed = LEAST(owed, public.chest_size(total)) WHERE user_id = g.user_id;
    PERFORM public.keep_light(g.user_id);
  END IF;
  RETURN true;
END $$;

-- ── Giving without money ─────────────────────────────────────────────────
-- Extra shards a player puts into the community chest: as many as they say, or what they have.
CREATE OR REPLACE FUNCTION public.put_in_community_chest(_user uuid, _shards integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  PERFORM public.open_chest(_user);
  SELECT LEAST(extra, GREATEST(_shards, 0)) INTO n FROM public.chests WHERE user_id = _user FOR UPDATE;
  IF n > 0 THEN
    UPDATE public.chests SET extra = extra - n, put_back = put_back + n WHERE user_id = _user;
    PERFORM public.move_given_shards(n);
    INSERT INTO public.giving_weeks (user_id) VALUES (_user) ON CONFLICT DO NOTHING;
    PERFORM public.keep_light(_user);
  END IF;
  RETURN public.open_chest(_user) || jsonb_build_object('put', n, 'light', public.light_of(_user));
END $$;

-- What the give page shows a player about themselves.
CREATE OR REPLACE FUNCTION public.my_giving(_user uuid, _live boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT jsonb_build_object('given', public.given_by(_user), 'light', public.light_of(_user), 'weekly', (
    SELECT jsonb_build_object('id', w.id, 'cents', w.cents, 'state', w.state, 'next_at', w.next_at)
      FROM public.weekly_gifts w WHERE w.user_id = _user AND w.live = _live AND w.state <> 'ended' ORDER BY w.created_at DESC LIMIT 1))
$$;

-- ── Points ───────────────────────────────────────────────────────────────
-- The same as in 20261227060000_levels_and_badges.sql, with one more: 10 for each week in which they gave.
CREATE OR REPLACE FUNCTION public.point_sources(_user uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH did AS (
    SELECT 'big' AS size, 10 AS worth, p.created_at AS at FROM public.custom_pieces p WHERE p.author_id = _user AND p.visibility = 'public' AND NOT p.is_hidden
    UNION ALL SELECT 'big', 10, p.created_at FROM public.published_games p WHERE p.author_id = _user AND NOT p.is_hidden
    UNION ALL SELECT CASE WHEN g.with_person THEN 'big' ELSE 'small' END, CASE WHEN g.with_person THEN 5 ELSE 2 END, g.ended FROM public.finished_games(_user) g WHERE g.counts
    UNION ALL SELECT 'small', 2, c.created_at FROM public.game_comments c WHERE c.author_id = _user AND NOT c.is_hidden
    UNION ALL SELECT 'small', 2, t.created_at FROM public.forum_topics t WHERE t.author_id = _user
    UNION ALL SELECT 'small', 2, r.created_at FROM public.forum_replies r WHERE r.author_id = _user
  ), days AS (
    SELECT size, LEAST(sum(worth), CASE size WHEN 'big' THEN 50 ELSE 20 END) AS points FROM did GROUP BY size, (at AT TIME ZONE 'UTC')::date
  )
  SELECT jsonb_build_object(
    'plays', 2 * COALESCE((SELECT l.plays FROM public.player_levels l WHERE l.user_id = _user), 0),
    'likes', 3 * ((SELECT count(*) FROM public.game_likes k JOIN public.published_games p ON p.id = k.game_id WHERE p.author_id = _user AND NOT p.is_hidden AND k.user_id <> _user)
                + (SELECT count(*) FROM public.piece_likes k JOIN public.custom_pieces p ON p.id = k.piece_id WHERE p.author_id = _user AND NOT p.is_hidden AND k.user_id <> _user)),
    'big', COALESCE((SELECT sum(points) FROM days WHERE size = 'big'), 0),
    'small', COALESCE((SELECT sum(points) FROM days WHERE size = 'small'), 0),
    'given', 10 * (SELECT count(*) FROM public.giving_weeks w WHERE w.user_id = _user))
$$;
REVOKE ALL ON FUNCTION public.point_sources(uuid) FROM PUBLIC, anon, authenticated;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['gifts_go_last()', 'community_shards()', 'move_given_shards(integer)', 'light_of(uuid)', 'light_keepers(boolean)', 'keep_light(uuid)', 'gift_shards(integer)',
    'take_gift(uuid, uuid, text, text, text, boolean, integer, boolean, boolean, integer)', 'settle_gift(text, bigint, bigint)', 'put_in_community_chest(uuid, integer)', 'my_giving(uuid, boolean)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

-- Giving to the community chest. A player buys shards for everybody, once or every week. Their own chest
-- fills up at once, grows for good with all they have given, and gets bonus shards that stay.
-- Only adds things, so it can run before the code that uses it. The numbers are the same as in
-- src/lib/gifts.ts. A test keeps them alike. Only the payment service's signed notice gets a gift in here.

-- ── What was given ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Kept without a name when the account is gone, because the money still has to add up.
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- The service's own number for the payment. The same one can't come in twice.
  payment text NOT NULL UNIQUE,
  -- What a refund goes by.
  charge text UNIQUE,
  -- The weekly gift it's part of, and whether it's the first one of it.
  weekly text,
  starts boolean NOT NULL DEFAULT false,
  cents integer NOT NULL CHECK (cents >= 500),
  -- False for a try with a test card.
  live boolean NOT NULL,
  -- Their name goes in the feed. Only when they want that.
  show_name boolean NOT NULL DEFAULT false,
  shards integer NOT NULL CHECK (shards > 0),
  bonus integer NOT NULL CHECK (bonus > 0),
  -- "Give it to everybody": how much of the bonus went into the community chest. Null until they pick.
  shared integer CHECK (shared >= 0),
  -- What went back to them, and which shards were taken back for it.
  returned integer NOT NULL DEFAULT 0 CHECK (returned BETWEEN 0 AND cents),
  shards_back integer NOT NULL DEFAULT 0 CHECK (shards_back >= 0),
  bonus_back integer NOT NULL DEFAULT 0 CHECK (bonus_back >= 0),
  given_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gifts_user_idx ON public.gifts (user_id);
CREATE INDEX IF NOT EXISTS gifts_given_idx ON public.gifts (given_at DESC);
ALTER TABLE public.gifts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gifts FROM anon, authenticated;
GRANT ALL ON public.gifts TO service_role;

-- Gifts that come every week, as the payment service last described them.
CREATE TABLE IF NOT EXISTS public.weekly_gifts (
  id text PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  cents integer NOT NULL CHECK (cents >= 500),
  live boolean NOT NULL,
  state text NOT NULL CHECK (state IN ('active', 'failing', 'ended')),
  next_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS weekly_gifts_user_idx ON public.weekly_gifts (user_id);
ALTER TABLE public.weekly_gifts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weekly_gifts FROM anon, authenticated;
GRANT ALL ON public.weekly_gifts TO service_role;

INSERT INTO public.badges (id) VALUES
  ('light-keeper')
ON CONFLICT (id) DO NOTHING;

-- ── A gift comes in ──────────────────────────────────────────────────────
-- What a chest holds, for all they've given together: silver, gold, crystal.
CREATE OR REPLACE FUNCTION public.chest_size(_cents bigint)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN _cents >= 5000 THEN 500 WHEN _cents >= 2500 THEN 250 WHEN _cents >= 1500 THEN 150 ELSE 100 END
$$;
CREATE OR REPLACE FUNCTION public.given_by(_user uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT COALESCE(sum(cents - returned), 0) FROM public.gifts WHERE user_id = _user
$$;

-- Counts a gift, once. False when it was in already.
CREATE OR REPLACE FUNCTION public.take_gift(_id uuid, _user uuid, _payment text, _charge text, _weekly text, _starts boolean, _cents integer, _live boolean, _show boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  who uuid := (SELECT u.id FROM auth.users u WHERE u.id = _user);
  gift uuid := _id;
  chestful integer;
  chests_full integer;
BEGIN
  -- One gift of a player at a time, so that two at once both count toward the size of the chest.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('gift:' || COALESCE(_user::text, '')));
  IF EXISTS (SELECT 1 FROM public.gifts WHERE payment = _payment OR charge = _charge) THEN RETURN false; END IF;
  -- Every later week of a weekly gift carries the number of its first.
  IF EXISTS (SELECT 1 FROM public.gifts WHERE id = _id) THEN gift := gen_random_uuid(); END IF;
  chestful := public.chest_size(public.given_by(who) + _cents);
  chests_full := (_cents / 500) * (CASE WHEN _weekly IS NULL THEN 1 ELSE 2 END) + (CASE WHEN _weekly IS NOT NULL AND _starts THEN 1 ELSE 0 END);
  INSERT INTO public.gifts (id, user_id, payment, charge, weekly, starts, cents, live, show_name, shards, bonus)
    VALUES (gift, who, _payment, _charge, _weekly, _starts, _cents, _live, _show, _cents, chests_full * chestful)
    ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  -- Always a player's own chest first and then the one for everybody, so two of these can't wait for each other.
  IF who IS NOT NULL THEN PERFORM public.open_chest(who); END IF;
  PERFORM public.community_shards();
  PERFORM public.return_community_shards(_cents);
  IF who IS NULL THEN RETURN true; END IF;

  -- Full right away, and that doesn't come out of the community chest.
  UPDATE public.chests SET size = chestful, daily = GREATEST(daily, chestful), owed = 0, extra = extra + chests_full * chestful WHERE user_id = who;
  INSERT INTO public.shard_packs (user_id, what, shards) VALUES (who, 'gift:' || gift, chests_full * chestful) ON CONFLICT DO NOTHING;
  INSERT INTO public.player_badges (user_id, badge) VALUES (who, 'light-keeper') ON CONFLICT DO NOTHING;
  RETURN true;
END $$;

-- ── Money that goes back ─────────────────────────────────────────────────
-- A refund, or a payment they disputed: `_back` of the `_all` they paid is with them again. The same part
-- of the shards goes too, as far as it's still there, and nobody ends up below nothing. It says how things
-- stand, not what changed, so it can come twice, and a dispute we win puts the shards back.
CREATE OR REPLACE FUNCTION public.settle_gift(_charge text, _back bigint, _all bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  g public.gifts;
  now_back integer;
  s integer; -- shards that should be gone from the community chest, and from the bonus
  b integer;
  took integer;
  more integer;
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
  PERFORM public.community_shards();

  IF s > 0 THEN
    took := public.take_community_shards(s);
    more := 0;
    IF g.user_id IS NOT NULL THEN
      SELECT LEAST(b, extra) INTO more FROM public.chests WHERE user_id = g.user_id;
      more := COALESCE(more, 0);
      UPDATE public.chests SET extra = extra - more WHERE user_id = g.user_id;
    END IF;
    -- What they passed on to everybody is in the community chest.
    IF more < b AND COALESCE(g.shared, 0) > 0 THEN more := more + public.take_community_shards(LEAST(b - more, g.shared)); END IF;
    UPDATE public.gifts SET shards_back = shards_back + took, bonus_back = bonus_back + more WHERE id = g.id;
  ELSE
    -- Only as many come back as were taken.
    took := LEAST(-s, g.shards_back);
    more := LEAST(-b, g.bonus_back);
    PERFORM public.return_community_shards(took);
    UPDATE public.chests SET extra = extra + more WHERE user_id = g.user_id;
    UPDATE public.gifts SET shards_back = shards_back - took, bonus_back = bonus_back - more WHERE id = g.id;
  END IF;

  IF g.user_id IS NOT NULL THEN
    total := public.given_by(g.user_id);
    UPDATE public.chests SET size = public.chest_size(total), daily = LEAST(daily, public.chest_size(total)), owed = LEAST(owed, public.chest_size(total)) WHERE user_id = g.user_id;
    IF total > 0 THEN INSERT INTO public.player_badges (user_id, badge) VALUES (g.user_id, 'light-keeper') ON CONFLICT DO NOTHING;
    ELSE DELETE FROM public.player_badges WHERE user_id = g.user_id AND badge = 'light-keeper'; END IF;
  END IF;
  RETURN true;
END $$;

-- ── What they do with their bonus ────────────────────────────────────────
-- Extra shards a player puts into the community chest: as many as they say, or what they have.
CREATE OR REPLACE FUNCTION public.put_in_community_chest(_user uuid, _shards integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  PERFORM public.open_chest(_user);
  SELECT LEAST(extra, GREATEST(_shards, 0)) INTO n FROM public.chests WHERE user_id = _user FOR UPDATE;
  UPDATE public.chests SET extra = extra - n WHERE user_id = _user;
  PERFORM public.return_community_shards(n);
  RETURN public.open_chest(_user) || jsonb_build_object('put', n);
END $$;

-- "Keep my bonus" or "Give it to everybody", once for each gift.
CREATE OR REPLACE FUNCTION public.choose_bonus(_user uuid, _gift uuid, _all boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  g public.gifts;
  chest jsonb;
BEGIN
  SELECT * INTO g FROM public.gifts WHERE id = _gift AND user_id = _user AND shared IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN public.open_chest(_user) || '{"put": 0}'; END IF;
  chest := public.put_in_community_chest(_user, CASE WHEN _all THEN g.bonus - g.bonus_back ELSE 0 END);
  UPDATE public.gifts SET shared = (chest->>'put')::integer WHERE id = g.id;
  RETURN chest;
END $$;

-- ── Weekly gifts ─────────────────────────────────────────────────────────
-- One that has ended stays ended: notices can come in any order.
CREATE OR REPLACE FUNCTION public.keep_weekly(_id text, _user uuid, _cents integer, _live boolean, _state text, _next timestamptz)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  INSERT INTO public.weekly_gifts AS w (id, user_id, cents, live, state, next_at)
    VALUES (_id, (SELECT u.id FROM auth.users u WHERE u.id = _user), _cents, _live, _state, _next)
    ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, next_at = EXCLUDED.next_at WHERE w.state <> 'ended'
$$;

-- What the give page shows a player about themselves.
CREATE OR REPLACE FUNCTION public.my_giving(_user uuid, _live boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT jsonb_build_object('given', public.given_by(_user), 'weekly', (
    SELECT jsonb_build_object('id', w.id, 'cents', w.cents, 'state', w.state, 'next_at', w.next_at)
      FROM public.weekly_gifts w WHERE w.user_id = _user AND w.live = _live AND w.state <> 'ended' ORDER BY w.created_at DESC LIMIT 1))
$$;

-- Shards that were paid for in the last 30 days and not paid back. The AI's day and month make room for them.
CREATE OR REPLACE FUNCTION public.paid_shards()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT LEAST(COALESCE(sum((shards + bonus)::bigint * (cents - returned) / cents), 0), 10000000)::integer
    FROM public.gifts WHERE live AND given_at > now() - interval '30 days'
$$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['chest_size(bigint)', 'given_by(uuid)', 'take_gift(uuid, uuid, text, text, text, boolean, integer, boolean, boolean)', 'settle_gift(text, bigint, bigint)',
    'put_in_community_chest(uuid, integer)', 'choose_bonus(uuid, uuid, boolean)', 'keep_weekly(text, uuid, integer, boolean, text, timestamptz)', 'my_giving(uuid, boolean)', 'paid_shards()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

-- Three gifts of shards, the Wizard puts his own mistakes right for free, and easy ways to tell us things.
-- Only adds things, so it can run before the code that uses it. The numbers are the same as in
-- src/lib/shards.ts. A test keeps them alike.

-- ── Gifts ────────────────────────────────────────────────────────────────
-- What a player asked the Wizard for, shown with what he made, so that others learn what to ask. Only
-- when its maker shares it and leaves that on.
ALTER TABLE public.custom_pieces ADD COLUMN IF NOT EXISTS wish text CHECK (length(wish) <= 400);
ALTER TABLE public.published_games ADD COLUMN IF NOT EXISTS wish text CHECK (length(wish) <= 400);
-- For a game the same mark as for a piece.
ALTER TABLE public.published_games ADD COLUMN IF NOT EXISTS made_with text[] NOT NULL DEFAULT '{}'
  CHECK (made_with <@ ARRAY['wizard', 'drawing']);

-- A friend who joined from a player's link. Once they have finished a game, both get 100 shards. The
-- link holds the start of the player's own number, so no name goes along.
CREATE TABLE IF NOT EXISTS public.friends_brought (
  friend uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  brought_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  played_at timestamptz,
  -- Whether it brings shards to who brought them: ten friends in any 30 days do.
  counts boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS friends_brought_by_idx ON public.friends_brought (brought_by);
ALTER TABLE public.friends_brought ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.friends_brought FROM anon, authenticated;
GRANT ALL ON public.friends_brought TO service_role;

-- Only for an account made in the last week, by somebody who was here before them.
CREATE OR REPLACE FUNCTION public.note_friend(_user uuid, _code text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF _code !~ '^[0-9a-f]{12}$' THEN RETURN false; END IF;
  INSERT INTO public.friends_brought (friend, brought_by)
    SELECT f.id, b.id FROM auth.users f, auth.users b JOIN public.profiles p ON p.id = b.id
     WHERE f.id = _user AND NOT f.is_anonymous AND f.created_at > now() - interval '7 days'
       AND b.id BETWEEN (_code || repeat('0', 20))::uuid AND (_code || repeat('f', 20))::uuid
       AND NOT b.is_anonymous AND p.onboarded AND b.created_at < f.created_at
     LIMIT 1
    ON CONFLICT DO NOTHING;
  RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.friend_played(_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE _by uuid;
BEGIN
  SELECT brought_by INTO _by FROM public.friends_brought WHERE friend = _user AND played_at IS NULL;
  IF _by IS NULL THEN RETURN; END IF;
  -- One at a time, so that two friends at once can't both be the tenth.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(_by::text));
  UPDATE public.friends_brought SET played_at = now(),
    counts = (SELECT count(*) < 10 FROM public.friends_brought o WHERE o.brought_by = _by AND o.counts AND o.played_at > now() - interval '30 days')
    WHERE friend = _user AND played_at IS NULL;
END $$;

-- The same as in 20261228220000_shards.sql, with more packs: 100 for everybody who joined early,
-- 100 for the first thing they share with everyone that the Wizard made, and 100 for each friend they
-- brought, who gets the same. These are a present from us, so they don't come out of the community chest. A new chest doesn't either: only what's used is filled up from it.
CREATE OR REPLACE FUNCTION public.open_chest(_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  c public.chests;
  won integer;
  raid integer;
  got integer;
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
      SELECT _user, b.badge, r.shards FROM public.player_badges b
        JOIN (VALUES ('dungeon-raid-easy', 100), ('dungeon-raid-normal', 150), ('dungeon-raid-hard', 250), ('dungeon-raid-impossible', 500),
          ('early-adopter', 100)) AS r (badge, shards) ON r.badge = b.badge
       WHERE b.user_id = _user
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

-- ── "Not what I meant" ───────────────────────────────────────────────────
-- An ask of the Wizard is kept for a day, like a drawing is, with how often he has tried to put it right.
-- A visitor's ask has no account. It's theirs once they sign up, because only their page knows its number.
ALTER TABLE public.paid_drawings ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.paid_drawings ADD COLUMN IF NOT EXISTS fixes integer NOT NULL DEFAULT 0 CHECK (fixes BETWEEN 0 AND 2);

CREATE OR REPLACE FUNCTION public.keep_visitor_ask(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  DELETE FROM public.paid_drawings WHERE user_id IS NULL AND created_at < now() - interval '1 day';
  DELETE FROM public.wizard_answers WHERE created_at < now() - interval '180 days';
  INSERT INTO public.paid_drawings (id, daily, extra) VALUES (_id, 0, 0);
END $$;

-- One free try to put it right, two for each ask. False when there is none left.
CREATE OR REPLACE FUNCTION public.take_free_fix(_user uuid, _id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.paid_drawings SET fixes = fixes + 1, user_id = _user
    WHERE id = _id AND (user_id = _user OR user_id IS NULL) AND fixes < 2 AND created_at > now() - interval '1 day';
  RETURN FOUND;
END $$;
-- He couldn't answer, so it doesn't count.
CREATE OR REPLACE FUNCTION public.return_free_fix(_user uuid, _id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  UPDATE public.paid_drawings SET fixes = fixes - 1 WHERE id = _id AND user_id = _user AND fixes > 0
$$;
-- Still wrong after both: what the ask took goes back, once.
CREATE OR REPLACE FUNCTION public.return_wrong_ask(_user uuid, _id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.paid_drawings WHERE id = _id AND user_id = _user AND fixes = 2) THEN RETURN public.open_chest(_user) || '{"back": 0}'; END IF;
  RETURN public.return_drawing_shards(_user, _id);
END $$;

-- What players say he got right or wrong, to make him better: the wish, what was there, what he made and
-- what they said about it. Nobody's name or account. It's gone after half a year.
CREATE TABLE IF NOT EXISTS public.wizard_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  makes text NOT NULL CHECK (makes IN ('piece', 'game')),
  wish text NOT NULL,
  made jsonb NOT NULL,
  words text,
  is_right boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.wizard_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wizard_answers FROM anon, authenticated;
GRANT ALL ON public.wizard_answers TO service_role;

CREATE OR REPLACE FUNCTION public.keep_mistake(_makes text, _wish text, _made jsonb, _words text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  DELETE FROM public.wizard_answers WHERE created_at < now() - interval '180 days';
  INSERT INTO public.wizard_answers (makes, wish, made, words) VALUES (_makes, _wish, _made, _words);
END $$;

-- A tap on the thumb. Once for each ask, which keeps no trace of whose it was here.
ALTER TABLE public.paid_drawings ADD COLUMN IF NOT EXISTS thumb boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.right_ask(_user uuid, _id uuid, _makes text, _wish text, _made jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.paid_drawings SET thumb = true WHERE id = _id AND user_id = _user AND NOT thumb;
  IF FOUND THEN INSERT INTO public.wizard_answers (makes, wish, made, is_right) VALUES (_makes, _wish, _made, true); END IF;
END $$;

-- ── Feedback ─────────────────────────────────────────────────────────────
-- "Give feedback" arrives with the support messages, under a topic of its own.
ALTER TABLE public.support_messages DROP CONSTRAINT IF EXISTS support_messages_topic_check;
ALTER TABLE public.support_messages ADD CONSTRAINT support_messages_topic_check
  CHECK (topic IN ('bug', 'idea', 'account', 'copyright', 'other', 'feedback'));

-- A wish the Wizard couldn't make, or something wrong with a piece, joins the requests with what was on
-- the screen. Empty for the ones from before.
ALTER TABLE public.piece_ability_requests ADD COLUMN IF NOT EXISTS kind text CHECK (kind IN ('wish', 'bug'));
ALTER TABLE public.piece_ability_requests ADD COLUMN IF NOT EXISTS details jsonb;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['open_chest(uuid)', 'note_friend(uuid, text)', 'friend_played(uuid)', 'keep_visitor_ask(uuid)', 'take_free_fix(uuid, uuid)', 'return_free_fix(uuid, uuid)',
    'return_wrong_ask(uuid, uuid)', 'keep_mistake(text, text, jsonb, text)', 'right_ask(uuid, uuid, text, text, jsonb)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

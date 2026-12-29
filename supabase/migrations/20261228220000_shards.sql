-- Shards of light: what the AI in the piece maker costs. Every account has a chest that fills back
-- up once a day, and every refill comes out of one community chest that everybody can see. The
-- developer fills that one up every Monday. Takes the place of the free AI credits.
-- Only adds things, so it can run before the code that uses it. The numbers are the same as in
-- src/lib/shards.ts. A test keeps them alike. Days and weeks go by California time.

-- ── The community chest ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_chest (
  one boolean PRIMARY KEY DEFAULT true CHECK (one),
  shards integer NOT NULL DEFAULT 0 CHECK (shards >= 0),
  -- The Monday it was last filled for.
  filled_for date
);
ALTER TABLE public.community_chest ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.community_chest FROM anon, authenticated;
GRANT ALL ON public.community_chest TO service_role;
INSERT INTO public.community_chest DEFAULT VALUES ON CONFLICT DO NOTHING;

-- How much is in it. The first look in a new week fills it up. With more in it already, it stays as it is.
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

-- Takes this many out, or what there is. Answers with how many it took.
CREATE OR REPLACE FUNCTION public.take_community_shards(_want integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE took integer;
BEGIN
  PERFORM public.community_shards();
  SELECT LEAST(shards, GREATEST(_want, 0)) INTO took FROM public.community_chest FOR UPDATE;
  -- Supabase turns down an UPDATE that has no WHERE.
  UPDATE public.community_chest SET shards = shards - took WHERE one;
  RETURN took;
END $$;

-- ── A player's own chest ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.chests (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  -- What it fills back up to.
  size integer NOT NULL DEFAULT 100 CHECK (size >= 100),
  daily integer NOT NULL DEFAULT 100 CHECK (daily >= 0),
  -- Won or given. They stay until they're used, and are used last.
  extra integer NOT NULL DEFAULT 0 CHECK (extra >= 0),
  filled_on date NOT NULL,
  -- What the community chest couldn't give of today's refill. It still comes if there's more today.
  owed integer NOT NULL DEFAULT 0 CHECK (owed >= 0),
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.chests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chests FROM anon, authenticated;
GRANT ALL ON public.chests TO service_role;

-- Shards that come only once: for each level of Dungeon Raid, and for the free drawings from before.
CREATE TABLE IF NOT EXISTS public.shard_packs (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  what text NOT NULL,
  shards integer NOT NULL CHECK (shards > 0),
  told boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, what)
);
ALTER TABLE public.shard_packs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shard_packs FROM anon, authenticated;
GRANT ALL ON public.shard_packs TO service_role;

-- Opens a player's chest: makes it the first time, fills it up the first time each day, and puts
-- in what they won. A raid pack is always whole, also when the community chest is nearly empty,
-- and so are the first 100.
CREATE OR REPLACE FUNCTION public.open_chest(_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  c public.chests;
  won integer;
  got integer;
BEGIN
  INSERT INTO public.chests (user_id, filled_on) VALUES (_user, today) ON CONFLICT DO NOTHING;
  IF FOUND THEN
    PERFORM public.take_community_shards(100);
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
        JOIN (VALUES ('dungeon-raid-easy', 100), ('dungeon-raid-normal', 150), ('dungeon-raid-hard', 250), ('dungeon-raid-impossible', 500)) AS r (badge, shards) ON r.badge = b.badge
       WHERE b.user_id = _user
      ON CONFLICT DO NOTHING RETURNING shard_packs.shards
  ) SELECT COALESCE(sum(packs.shards), 0) INTO won FROM packs;
  IF won > 0 THEN
    PERFORM public.take_community_shards(won);
    c.extra := c.extra + won;
  END IF;

  UPDATE public.chests SET daily = c.daily, extra = c.extra, filled_on = c.filled_on, owed = c.owed WHERE user_id = _user;
  RETURN jsonb_build_object('daily', c.daily, 'size', c.size, 'extra', c.extra, 'community', public.community_shards(), 'filled', COALESCE(got, 0),
    'won', COALESCE((SELECT jsonb_agg(jsonb_build_object('what', p.what, 'shards', p.shards) ORDER BY p.created_at, p.shards) FROM public.shard_packs p WHERE p.user_id = _user AND NOT p.told), '[]'));
END $$;

-- They've been told about these.
CREATE OR REPLACE FUNCTION public.chest_told(_user uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  UPDATE public.shard_packs SET told = true WHERE user_id = _user AND NOT told
$$;

-- Pays before anything is made, so two taps at once can't share the same shards. Today's go first.
-- 'paid' says where they came from, or is null when there weren't enough.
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
  RETURN chest || jsonb_build_object('daily', c.daily - d, 'extra', c.extra - (_shards - d), 'paid', jsonb_build_object('daily', d, 'extra', _shards - d));
END $$;

-- Nothing came of it, so they go back where they came from. When the chest was filled up for a new
-- day in between, what doesn't fit goes back into the community chest.
CREATE OR REPLACE FUNCTION public.return_shards(_user uuid, _daily integer, _extra integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE over integer;
BEGIN
  SELECT GREATEST(daily + GREATEST(_daily, 0) - GREATEST(size, daily), 0) INTO over FROM public.chests WHERE user_id = _user FOR UPDATE;
  PERFORM public.return_community_shards(over);
  UPDATE public.chests SET daily = daily + GREATEST(_daily, 0) - over, extra = extra + GREATEST(_extra, 0), used = GREATEST(used - GREATEST(_daily, 0) - GREATEST(_extra, 0), 0) WHERE user_id = _user;
  RETURN public.open_chest(_user);
END $$;

-- A visitor has no chest, so their one try comes straight out of the community chest: all of it or nothing.
CREATE OR REPLACE FUNCTION public.spend_community_shards(_shards integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  PERFORM public.community_shards();
  UPDATE public.community_chest SET shards = shards - _shards WHERE _shards > 0 AND shards >= _shards;
  RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION public.return_community_shards(_shards integer)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  UPDATE public.community_chest SET shards = shards + GREATEST(_shards, 0) WHERE one
$$;

-- A drawing takes a minute, and a phone can lose the connection in that time. What was paid for it is
-- kept here until it's settled, so it can go back once, and never twice.
CREATE TABLE IF NOT EXISTS public.paid_drawings (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  daily integer NOT NULL CHECK (daily >= 0),
  extra integer NOT NULL CHECK (extra >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS paid_drawings_user ON public.paid_drawings (user_id);
ALTER TABLE public.paid_drawings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.paid_drawings FROM anon, authenticated;
GRANT ALL ON public.paid_drawings TO service_role;

CREATE OR REPLACE FUNCTION public.pay_drawing_shards(_user uuid, _id uuid, _shards integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE chest jsonb;
BEGIN
  DELETE FROM public.paid_drawings WHERE user_id = _user AND created_at < now() - interval '1 day';
  chest := public.spend_shards(_user, _shards);
  IF jsonb_typeof(chest->'paid') = 'object' THEN
    INSERT INTO public.paid_drawings (id, user_id, daily, extra)
      VALUES (_id, _user, (chest->'paid'->>'daily')::integer, (chest->'paid'->>'extra')::integer);
  END IF;
  RETURN chest;
END $$;

-- Gives back what's left of it, or this many of them. Nothing happens the second time.
CREATE OR REPLACE FUNCTION public.return_drawing_shards(_user uuid, _id uuid, _shards integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  d public.paid_drawings;
  e integer;
  n integer;
BEGIN
  SELECT * INTO d FROM public.paid_drawings WHERE id = _id AND user_id = _user FOR UPDATE;
  IF NOT FOUND THEN RETURN public.open_chest(_user) || '{"back": 0}'; END IF;
  n := LEAST(COALESCE(_shards, d.daily + d.extra), d.daily + d.extra);
  IF n < 0 THEN RAISE EXCEPTION 'nothing to give back'; END IF;
  -- The ones that stay go back first.
  e := LEAST(n, d.extra);
  IF n = d.daily + d.extra THEN DELETE FROM public.paid_drawings WHERE id = _id;
  ELSE UPDATE public.paid_drawings SET extra = extra - e, daily = daily - (n - e) WHERE id = _id; END IF;
  RETURN public.return_shards(_user, n - e, e) || jsonb_build_object('back', n);
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['community_shards()', 'take_community_shards(integer)', 'open_chest(uuid)', 'chest_told(uuid)', 'spend_shards(uuid, integer)',
    'return_shards(uuid, integer, integer)', 'spend_community_shards(integer)', 'return_community_shards(integer)',
    'pay_drawing_shards(uuid, uuid, integer)', 'return_drawing_shards(uuid, uuid, integer)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

-- ── How a piece was made ─────────────────────────────────────────────────
-- 'wizard' when the Wizard made it, 'drawing' when he drew its picture. Pieces from before don't say.
ALTER TABLE public.custom_pieces ADD COLUMN IF NOT EXISTS made_with text[] NOT NULL DEFAULT '{}'
  CHECK (made_with <@ ARRAY['wizard', 'drawing']);

-- ── Three badges for it ──────────────────────────────────────────────────
INSERT INTO public.badges (id) VALUES
  ('first-spell'),
  ('painted'),
  ('ten-pieces')
ON CONFLICT (id) DO NOTHING;

-- The same as in 20261227060000_levels_and_badges.sql, with 'spells' and 'drawings' added.
CREATE OR REPLACE FUNCTION public.badge_counts(_user uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH g AS MATERIALIZED (SELECT * FROM public.finished_games(_user)),
  -- Wins with no other result between them share a number.
  runs AS (
    SELECT count(*) AS n FROM (
      SELECT x.won, count(*) FILTER (WHERE NOT x.won) OVER (ORDER BY x.ended, x.id) AS run FROM g x WHERE x.counts
    ) r WHERE r.won GROUP BY r.run
  )
  SELECT jsonb_build_object(
    'games', (SELECT count(*) FROM g WHERE counts),
    'wins', (SELECT count(*) FROM g WHERE won),
    'streak', COALESCE((SELECT max(n) FROM runs), 0),
    -- The last move was a pawn's, and it stayed one.
    'pawn_mates', (SELECT count(*) FROM g WHERE won AND reason = 'checkmate' AND (
        SELECT v.m->'piece'->>'id' = 'P' AND v.m->>'promotion' IS NULL FROM (
          SELECT CASE WHEN g.with_person
            THEN (SELECT mm.move FROM public.match_moves mm WHERE mm.match_id = g.id ORDER BY mm.ply DESC LIMIT 1)
            ELSE (SELECT s.moves->-1 FROM public.solo_games s WHERE s.id = g.id) END AS m) v)),
    'hard_wins', (SELECT count(*) FROM g WHERE won AND difficulty IN ('hard', 'expert', 'master')),
    'sets', COALESCE((SELECT cardinality(l.sets) FROM public.player_levels l WHERE l.user_id = _user), 0),
    'pieces', (SELECT count(*) FROM public.custom_pieces p WHERE p.author_id = _user),
    'spells', (SELECT count(*) FROM public.custom_pieces p WHERE p.author_id = _user AND 'wizard' = ANY (p.made_with)),
    'drawings', (SELECT count(*) FROM public.custom_pieces p WHERE p.author_id = _user AND 'drawing' = ANY (p.made_with)),
    'shared_games', (SELECT count(*) FROM public.published_games p WHERE p.author_id = _user AND NOT p.is_hidden),
    'people', COALESCE((SELECT max(n) FROM (
        SELECT count(*) AS n FROM public.game_people w JOIN public.published_games p ON p.id = w.game_id
         WHERE p.author_id = _user AND NOT p.is_hidden GROUP BY w.game_id) x), 0),
    'remixes', (SELECT count(*) FROM public.custom_pieces c JOIN public.custom_pieces o ON o.id = c.remixed_from_id WHERE o.author_id = _user AND c.author_id <> _user)
             + (SELECT count(*) FROM public.published_games c JOIN public.published_games o ON o.id = c.remixed_from_id WHERE o.author_id = _user AND c.author_id <> _user),
    'comments', (SELECT count(*) FROM public.game_comments c WHERE c.author_id = _user AND NOT c.is_hidden)
              + (SELECT count(*) FROM public.forum_replies r WHERE r.author_id = _user),
    'answers', COALESCE((SELECT max(n) FROM (
        SELECT count(*) AS n FROM public.forum_topics t JOIN public.forum_replies r ON r.topic_id = t.id AND r.author_id <> _user
         WHERE t.author_id = _user GROUP BY t.id) x), 0),
    'friends', (SELECT count(*) FROM g JOIN public.matches m ON m.id = g.id WHERE g.with_person AND g.counts AND m.host_id = _user AND m.visibility = 'link'),
    'early', (SELECT count(*) FROM public.profiles p WHERE p.id = _user AND p.created_at < '2027-01-01 08:00+00'),
    'quick_mates', (SELECT count(*) FROM g WHERE won AND reason = 'checkmate' AND moves <= 20),
    'long_games', (SELECT count(*) FROM g WHERE counts AND moves >= 200),
    'stalemates', (SELECT count(*) FROM g WHERE counts AND reason = 'stalemate')
  )
$$;
REVOKE ALL ON FUNCTION public.badge_counts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.badge_counts(uuid) TO service_role;

-- The same as before, with the three new rules.
CREATE OR REPLACE FUNCTION public.earned_badges(c jsonb, _all_sets integer)
RETURNS TABLE (badge text) LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT r.badge FROM (VALUES
    ('early-adopter', 'early', 1), ('first-game', 'games', 1), ('first-win', 'wins', 1), ('ten-wins', 'wins', 10), ('fifty-wins', 'wins', 50),
    ('long-win-streak', 'streak', 5), ('checkmate-with-a-pawn', 'pawn_mates', 1), ('beat-hard-computer', 'hard_wins', 1),
    ('first-custom-piece', 'pieces', 1), ('ten-pieces', 'pieces', 10), ('first-spell', 'spells', 1), ('painted', 'drawings', 1),
    ('made-a-game', 'shared_games', 1), ('game-played-by-others', 'people', 10),
    ('played-by-100', 'people', 100), ('remixed', 'remixes', 1), ('first-comment', 'comments', 1),
    ('topic-five-replies', 'answers', 5), ('invited-a-friend', 'friends', 1),
    ('quick-mate', 'quick_mates', 1), ('long-haul', 'long_games', 1), ('stalemate', 'stalemates', 1)
  ) AS r (badge, what, goal) WHERE (c->>r.what)::integer >= r.goal
  UNION ALL SELECT 'tried-every-set' WHERE _all_sets > 0 AND (c->>'sets')::integer >= _all_sets
$$;

-- Levels and the badges page. Points come from what a player already did: what others played and
-- liked, what they shared, and the games they finished. Only adds things, so it can run before the
-- code that uses it. Until that code is live, nothing here shows anywhere.
--
-- A new badge is a row in public.badges, a rule in earned_badges() if it's given by itself, and
-- its name and picture in src/lib/badges.ts.

-- ── Where a player stands ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.player_levels (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  points integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  -- The rest is only for the server.
  -- Points by where they came from. None of them goes down, so neither does a level.
  sources jsonb NOT NULL DEFAULT '{}',
  -- What the player has been told about.
  told jsonb NOT NULL DEFAULT '{}',
  told_level integer NOT NULL DEFAULT 1,
  -- Games in which someone else played something of theirs. One game counts once,
  -- however many of their pieces stood in it.
  plays integer NOT NULL DEFAULT 0,
  shown_plays integer NOT NULL DEFAULT 0,
  noticed_plays integer NOT NULL DEFAULT 0,
  -- Chess sets they finished a game with.
  sets text[] NOT NULL DEFAULT '{}'
);
ALTER TABLE public.player_levels ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_levels FROM anon, authenticated;
GRANT SELECT (user_id, points, level) ON public.player_levels TO authenticated;
GRANT ALL ON public.player_levels TO service_role;
DROP POLICY IF EXISTS "Players see levels" ON public.player_levels;
CREATE POLICY "Players see levels" ON public.player_levels FOR SELECT TO authenticated USING (true);

-- Who played a shared game, for "10 people played your game". `who` is the player, or the same
-- one-way mark a visitor already has in the play limits. Never shown to anyone.
CREATE TABLE IF NOT EXISTS public.game_people (
  game_id uuid NOT NULL REFERENCES public.published_games(id) ON DELETE CASCADE,
  who text NOT NULL,
  PRIMARY KEY (game_id, who)
);
ALTER TABLE public.game_people ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_people FROM anon, authenticated;
GRANT ALL ON public.game_people TO service_role;

-- The same numbers as LEVEL_POINTS in src/lib/levels.ts. A test keeps them alike.
CREATE OR REPLACE FUNCTION public.level_for(_points integer)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT count(*)::integer FROM unnest(ARRAY[0, 10, 50, 150, 350, 700, 1300, 2200, 3500, 5000]) AS needed WHERE _points >= needed
$$;

-- ── When something happened is the server's to say ───────────────────────
-- Points are limited per day, so nobody can send a day of their own.
CREATE OR REPLACE FUNCTION public.stamp_time()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN NEW.created_at := OLD.created_at;
  ELSE NEW.created_at := now(); END IF;
  IF TG_TABLE_NAME = 'solo_games' THEN NEW.ended_at := NEW.created_at; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.stamp_time() FROM PUBLIC, anon, authenticated;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['solo_games', 'forum_topics', 'forum_replies', 'game_comments', 'custom_pieces', 'published_games'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS stamp_time ON public.%I', t);
    EXECUTE format('CREATE TRIGGER stamp_time BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.stamp_time()', t);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS game_comments_author_idx ON public.game_comments (author_id);
CREATE INDEX IF NOT EXISTS forum_topics_author_idx ON public.forum_topics (author_id);
CREATE INDEX IF NOT EXISTS forum_replies_author_idx ON public.forum_replies (author_id);
CREATE INDEX IF NOT EXISTS custom_pieces_author_idx ON public.custom_pieces (author_id);
CREATE INDEX IF NOT EXISTS published_games_author_idx ON public.published_games (author_id);
CREATE INDEX IF NOT EXISTS custom_pieces_remixed_idx ON public.custom_pieces (remixed_from_id) WHERE remixed_from_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS published_games_remixed_idx ON public.published_games (remixed_from_id) WHERE remixed_from_id IS NOT NULL;

-- ── The games a player finished ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.finished_games(_user uuid)
RETURNS TABLE (id uuid, ended timestamptz, with_person boolean, won boolean, reason text, moves integer, difficulty text, counts boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT g.*, g.moves > 0 AND (g.reason IS DISTINCT FROM 'resign' OR g.moves >= 10) FROM (
    SELECT s.id, s.ended_at, false, s.result = s.human_color, s.result_reason, s.ply_count, s.difficulty
      FROM public.solo_games s WHERE s.user_id = _user
    UNION ALL
    SELECT m.id, COALESCE(m.finished_at, m.updated_at), true,
           COALESCE(m.result = CASE WHEN (m.host_id = _user) = (m.host_color = 'w') THEN 'w' ELSE 'b' END, false), m.result_reason,
           (SELECT count(*)::integer FROM public.match_moves v WHERE v.match_id = m.id), NULL
      FROM public.matches m
     WHERE m.status = 'finished' AND m.host_id IS DISTINCT FROM m.guest_id AND (m.host_id = _user OR m.guest_id = _user)
  ) AS g (id, ended, with_person, won, reason, moves, difficulty)
$$;
REVOKE ALL ON FUNCTION public.finished_games(uuid) FROM PUBLIC, anon, authenticated;

-- ── What the badges go by ────────────────────────────────────────────────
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

INSERT INTO public.badges (id) VALUES
  ('first-game'), ('first-win'), ('ten-wins'), ('fifty-wins'), ('long-win-streak'), ('checkmate-with-a-pawn'),
  ('beat-hard-computer'), ('tried-every-set'), ('first-custom-piece'), ('made-a-game'), ('game-played-by-others'),
  ('played-by-100'), ('remixed'), ('first-comment'), ('topic-five-replies'), ('invited-a-friend'), ('found-a-bug'),
  ('early-adopter'), ('quick-mate'), ('long-haul'), ('stalemate')
ON CONFLICT (id) DO NOTHING;

-- Which badges these counts earn. The same goals as in src/lib/badges.ts. Staff give 'found-a-bug'.
CREATE OR REPLACE FUNCTION public.earned_badges(c jsonb, _all_sets integer)
RETURNS TABLE (badge text) LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT r.badge FROM (VALUES
    ('early-adopter', 'early', 1), ('first-game', 'games', 1), ('first-win', 'wins', 1), ('ten-wins', 'wins', 10), ('fifty-wins', 'wins', 50),
    ('long-win-streak', 'streak', 5), ('checkmate-with-a-pawn', 'pawn_mates', 1), ('beat-hard-computer', 'hard_wins', 1),
    ('first-custom-piece', 'pieces', 1), ('made-a-game', 'shared_games', 1), ('game-played-by-others', 'people', 10),
    ('played-by-100', 'people', 100), ('remixed', 'remixes', 1), ('first-comment', 'comments', 1),
    ('topic-five-replies', 'answers', 5), ('invited-a-friend', 'friends', 1),
    ('quick-mate', 'quick_mates', 1), ('long-haul', 'long_games', 1), ('stalemate', 'stalemates', 1)
  ) AS r (badge, what, goal) WHERE (c->>r.what)::integer >= r.goal
  UNION ALL SELECT 'tried-every-set' WHERE _all_sets > 0 AND (c->>'sets')::integer >= _all_sets
$$;

-- ── Points ───────────────────────────────────────────────────────────────
-- What others do has no limit. Sharing and games with people count up to 50 points a day,
-- games with the computer and talking up to 20.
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
    'small', COALESCE((SELECT sum(points) FROM days WHERE size = 'small'), 0))
$$;
REVOKE ALL ON FUNCTION public.point_sources(uuid) FROM PUBLIC, anon, authenticated;

-- Counts a player's points again and gives the badges they earned. Answers with the points this
-- added and the badges that are new. `_quiet` is for what was done before levels existed: those
-- badges go in as the oldest, so a chest won today still comes first.
CREATE OR REPLACE FUNCTION public.refresh_player(_user uuid, _all_sets integer DEFAULT 0, _quiet boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  l public.player_levels;
  s jsonb;
  total integer;
  fresh text[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _user AND NOT COALESCE(u.is_anonymous, false)) THEN RETURN NULL; END IF;
  INSERT INTO public.player_levels (user_id) VALUES (_user) ON CONFLICT DO NOTHING;
  SELECT * INTO l FROM public.player_levels WHERE user_id = _user FOR UPDATE;
  SELECT jsonb_object_agg(n.key, GREATEST(n.value::text::integer, COALESCE((l.sources->>n.key)::integer, 0))), sum(GREATEST(n.value::text::integer, COALESCE((l.sources->>n.key)::integer, 0)))
    INTO s, total FROM jsonb_each(public.point_sources(_user)) n;
  UPDATE public.player_levels SET sources = s, points = total, level = GREATEST(l.level, public.level_for(total)) WHERE user_id = _user;

  WITH given AS (
    INSERT INTO public.player_badges (user_id, badge, gift, earned_at)
    SELECT _user, e.badge, NULL, CASE WHEN _quiet THEN (SELECT p.created_at FROM public.profiles p WHERE p.id = _user) ELSE now() END
      FROM public.earned_badges(public.badge_counts(_user), _all_sets) e
    ON CONFLICT DO NOTHING RETURNING player_badges.badge
  ) SELECT array_agg(given.badge) INTO fresh FROM given;
  RETURN jsonb_build_object('gained', total - l.points, 'badges', COALESCE(to_jsonb(fresh), '[]'));
END $$;
REVOKE ALL ON FUNCTION public.refresh_player(uuid, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_player(uuid, integer, boolean) TO service_role;

-- What to tell a player now, each thing once: the points from what they did themselves, badges
-- just earned and a level they reached. `_set` is the chess set of a game they just finished.
CREATE OR REPLACE FUNCTION public.check_in(_user uuid, _set text DEFAULT NULL, _all_sets integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  l public.player_levels;
  news jsonb;
BEGIN
  IF _set IS NOT NULL THEN
    INSERT INTO public.player_levels (user_id, sets) VALUES (_user, ARRAY[_set])
    ON CONFLICT (user_id) DO UPDATE SET sets = player_levels.sets || _set
      WHERE NOT player_levels.sets @> ARRAY[_set] AND cardinality(player_levels.sets) < 60;
  END IF;
  news := public.refresh_player(_user, _all_sets);
  IF news IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO l FROM public.player_levels WHERE user_id = _user FOR UPDATE;
  UPDATE public.player_levels SET told = l.sources, told_level = l.level WHERE user_id = _user;
  RETURN jsonb_build_object(
    'points', l.points, 'level', l.level, 'badges', news->'badges',
    'from_level', l.told_level,
    'gained', (l.sources->>'big')::integer + (l.sources->>'small')::integer
            - COALESCE((l.told->>'big')::integer, 0) - COALESCE((l.told->>'small')::integer, 0));
END $$;
REVOKE ALL ON FUNCTION public.check_in(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_in(uuid, text, integer) TO service_role;

-- ── Plays ────────────────────────────────────────────────────────────────
-- count_play, and then a play for each maker whose number went up. Answers with those makers.
CREATE OR REPLACE FUNCTION public.count_play_for_makers(_who text, _player uuid, _game_id uuid, _builtin_id text, _piece_def_ids text[])
RETURNS TABLE (maker uuid, kind text, name text, link text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
#variable_conflict use_column
DECLARE
  game_before integer;
  pieces_before jsonb;
BEGIN
  SELECT g.play_count INTO game_before FROM public.published_games g WHERE g.id = _game_id FOR UPDATE;
  SELECT COALESCE(jsonb_object_agg(x.id, x.play_count), '{}') INTO pieces_before FROM (
    SELECT p.id, p.play_count FROM public.custom_pieces p WHERE p.def->>'id' = ANY (_piece_def_ids) AND p.visibility = 'public' ORDER BY p.id FOR UPDATE) x;
  PERFORM public.count_play(_who, _player, _game_id, _builtin_id, _piece_def_ids);
  INSERT INTO public.game_people (game_id, who)
    SELECT g.id, _who FROM public.published_games g WHERE g.id = _game_id AND g.play_count > game_before ON CONFLICT DO NOTHING;
  RETURN QUERY
    WITH up AS (
      SELECT DISTINCT ON (u.maker) u.* FROM (
        SELECT g.author_id AS maker, 'game' AS kind, g.name, '/g/' || g.slug AS link FROM public.published_games g WHERE g.id = _game_id AND g.play_count > game_before
        UNION ALL
        SELECT p.author_id, 'piece', p.name, '/pieces/' || p.slug FROM public.custom_pieces p
         WHERE pieces_before ? p.id::text AND p.play_count > (pieces_before->>p.id::text)::integer
      ) u WHERE u.maker IS NOT NULL ORDER BY u.maker, u.kind
    ), counted AS (
      INSERT INTO public.player_levels AS l (user_id, plays) SELECT up.maker, 1 FROM up
      ON CONFLICT (user_id) DO UPDATE SET plays = l.plays + 1 RETURNING l.user_id
    )
    SELECT up.maker, up.kind, up.name, up.link FROM up JOIN counted ON counted.user_id = up.maker;
END $$;
REVOKE ALL ON FUNCTION public.count_play_for_makers(text, uuid, uuid, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_play_for_makers(text, uuid, uuid, text, text[]) TO service_role;

-- One bell notice for plays, which counts up while it's unread. After it's read, a new one comes
-- a day later at the earliest, and has everything since then in it.
CREATE OR REPLACE FUNCTION public.notice_plays(_maker uuid, _kind text, _name text, _link text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  l public.player_levels;
  waiting record;
  n integer;
  same boolean;
BEGIN
  SELECT * INTO l FROM public.player_levels WHERE user_id = _maker FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT i.id, i.link, i.read_at, i.created_at INTO waiting FROM public.notifications i
   WHERE i.user_id = _maker AND i.kind = 'made_played' ORDER BY i.created_at DESC LIMIT 1;
  IF waiting.id IS NOT NULL AND waiting.read_at IS NULL THEN
    n := l.plays - l.noticed_plays;
    same := waiting.link = _link;
    UPDATE public.notifications SET
      title = (CASE WHEN same THEN 'Your ' || _kind || ' was' ELSE 'What you made was' END) || ' played ' || CASE WHEN n = 1 THEN 'once' WHEN n = 2 THEN 'twice' ELSE n || ' times' END || '. +' || 2 * n,
      body = CASE WHEN same THEN _name WHEN body LIKE '% and more' THEN body ELSE body || ' and more' END,
      created_at = now()
     WHERE id = waiting.id;
    UPDATE public.player_levels SET shown_plays = l.plays WHERE user_id = _maker;
  ELSIF waiting.id IS NULL OR waiting.created_at < now() - interval '1 day' THEN
    n := l.plays - l.shown_plays;
    INSERT INTO public.notifications (user_id, kind, title, body, link) VALUES (_maker, 'made_played',
      CASE WHEN n = 1 THEN 'Someone played your ' || _kind ELSE 'What you made was played ' || CASE WHEN n = 2 THEN 'twice' ELSE n || ' times' END END || '. +' || 2 * n, _name, _link);
    UPDATE public.player_levels SET noticed_plays = l.shown_plays, shown_plays = l.plays WHERE user_id = _maker;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.notice_plays(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notice_plays(uuid, text, text, text) TO service_role;

-- ── Credit for everything so far ─────────────────────────────────────────
-- Games and pieces were counted apart before, and one play can be in both, so the higher of the
-- two is used and never the sum.
INSERT INTO public.game_people (game_id, who)
  SELECT g.id, v.user_id::text FROM public.published_games g
    JOIN public.variant_plays v ON v.variant_key = 'published:' || g.id AND v.user_id <> g.author_id
ON CONFLICT DO NOTHING;
INSERT INTO public.player_levels (user_id, plays, shown_plays, noticed_plays)
  SELECT p.id, x.n, x.n, x.n FROM public.profiles p, LATERAL (SELECT GREATEST(
    COALESCE((SELECT sum(g.play_count) FROM public.published_games g WHERE g.author_id = p.id), 0),
    COALESCE((SELECT sum(c.play_count) FROM public.custom_pieces c WHERE c.author_id = p.id), 0))::integer AS n) x
   WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.id AND NOT COALESCE(u.is_anonymous, false))
ON CONFLICT (user_id) DO NOTHING;
SELECT public.refresh_player(user_id, 0, true) FROM public.player_levels WHERE sources = '{}';
UPDATE public.player_levels SET told = sources WHERE told = '{}';

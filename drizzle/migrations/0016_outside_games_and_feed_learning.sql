-- Outside games in the Home feed: one lasting post, ratings, the 60 days, and what the feed learns from. Only adds.

UPDATE public.use_limits SET most = 5 WHERE what = 'forum_topics' AND seconds = 86400;

-- ── One lasting post ─────────────────────────────────────────────────────
ALTER TABLE public.forum_topics
  ADD COLUMN IF NOT EXISTS rating_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_sum integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS maker_bumped_at timestamptz;
COMMENT ON COLUMN public.forum_topics.outside_key IS 'What the post is about, cleaned up, so a maker has one post per outside game. Never shown.';
COMMENT ON COLUMN public.forum_topics.maker_bumped_at IS 'When its maker last moved it up by answering or adding a demo. Once in 7 days.';

DROP TRIGGER IF EXISTS keep_rating_counts ON public.forum_topics;
CREATE TRIGGER keep_rating_counts BEFORE INSERT OR UPDATE ON public.forum_topics FOR EACH ROW EXECUTE FUNCTION public.keep_rating_counts();
CREATE OR REPLACE FUNCTION public.keep_maker_bump() RETURNS trigger
LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  NEW.maker_bumped_at := CASE WHEN TG_OP = 'UPDATE' THEN OLD.maker_bumped_at END;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.keep_maker_bump() FROM PUBLIC, anon, authenticated;
-- Named to run before check_showcase, which may set it.
DROP TRIGGER IF EXISTS aa_keep_maker_bump ON public.forum_topics;
CREATE TRIGGER aa_keep_maker_bump BEFORE INSERT OR UPDATE ON public.forum_topics FOR EACH ROW EXECUTE FUNCTION public.keep_maker_bump();

-- The same page with another ending is the same game. src/lib/outside-link.ts has the same rule.
CREATE OR REPLACE FUNCTION public.outside_key_of(_url text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT rtrim(regexp_replace(lower(regexp_replace(_url, '[?#].*$', '')), '^https://(www\.)?', ''), '/')
$$;
REVOKE EXECUTE ON FUNCTION public.outside_key_of(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.outside_key_of(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_showcase() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  playable boolean := NEW.shared_game_id IS NOT NULL OR NEW.shared_piece_id IS NOT NULL OR NEW.shared_builtin_id IS NOT NULL OR NEW.shared_design IS NOT NULL;
  r record;
BEGIN
  IF NEW.category IS DISTINCT FROM 'showcase' THEN
    NEW.stage := NULL; NEW.outside_url := NULL; NEW.outside_key := NULL; NEW.made_by := NULL;
    NEW.missing_rule := NULL; NEW.test_question := NULL; NEW.adaptation_note := NULL;
    RETURN NEW;
  END IF;
  NEW.made_by := left(nullif(btrim(NEW.made_by), ''), 80);
  NEW.missing_rule := left(nullif(btrim(NEW.missing_rule), ''), 140);
  NEW.test_question := left(nullif(btrim(NEW.test_question), ''), 200);
  NEW.adaptation_note := left(nullif(btrim(NEW.adaptation_note), ''), 300);
  NEW.outside_url := public.outside_link(NEW.outside_url);
  -- It began where it began. A version here comes on top of that.
  IF TG_OP = 'UPDATE' AND OLD.stage IN ('elsewhere', 'idea') THEN NEW.stage := OLD.stage;
  ELSIF NEW.stage IS NULL OR NEW.stage NOT IN ('here', 'elsewhere', 'idea') THEN NEW.stage := CASE WHEN playable THEN 'here' ELSE 'idea' END; END IF;
  IF NEW.stage = 'here' THEN
    NEW.outside_url := NULL;
    -- A game can be deleted later, so this only counts for a new post.
    IF TG_OP = 'INSERT' AND NOT playable THEN RAISE EXCEPTION 'Pick the game or piece you want to show.' USING ERRCODE = 'P0001'; END IF;
  ELSIF NEW.outside_url IS NOT NULL THEN NEW.stage := 'elsewhere';
  ELSIF NEW.stage = 'elsewhere' THEN RAISE EXCEPTION 'Add the link to your game.' USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.outside_url IS NOT DISTINCT FROM OLD.outside_url THEN
    NEW.outside_key := OLD.outside_key;
  ELSE
    NEW.outside_key := COALESCE(public.outside_key_of(NEW.outside_url),
      NEW.shared_game_id::text, NEW.shared_piece_id::text, NEW.shared_builtin_id, 'idea:' || lower(btrim(NEW.title)));
    IF me IS NOT NULL AND NOT public.current_user_is_staff() THEN
      -- An outside game has one post that keeps its likes and comments. The others can come back after a week.
      IF EXISTS (SELECT 1 FROM public.forum_topics t WHERE t.author_id = NEW.author_id AND t.id <> NEW.id AND t.outside_key = NEW.outside_key
                 AND (NEW.stage = 'elsewhere' OR t.created_at > now() - interval '7 days')) THEN
        IF NEW.stage = 'elsewhere' THEN RAISE EXCEPTION 'You already have a post for this game. Add what''s new to that one.' USING ERRCODE = 'P0001'; END IF;
        RAISE EXCEPTION 'You showed this one in the last 7 days. Add what''s new to that post instead.' USING ERRCODE = 'P0001';
      END IF;
      IF NEW.stage <> 'here' THEN
        FOR r IN SELECT * FROM public.use_limits WHERE what = 'showcase from elsewhere' LOOP
          IF NOT public.take_rate_limit(concat_ws(':', 'use', 'showcase', r.seconds, me), r.most, r.seconds) THEN
            RAISE EXCEPTION 'That''s % games from elsewhere today. Show the next one tomorrow.', r.most USING ERRCODE = 'P0001';
          END IF;
        END LOOP;
      END IF;
    END IF;
  END IF;
  -- Something to play was added, so it's news again.
  IF TG_OP = 'UPDATE' AND NEW.stage <> 'here' AND playable
     AND OLD.shared_game_id IS NULL AND OLD.shared_piece_id IS NULL AND OLD.shared_builtin_id IS NULL AND OLD.shared_design IS NULL
     AND COALESCE(OLD.maker_bumped_at, '-infinity') < now() - interval '7 days' THEN
    NEW.last_activity_at := now(); NEW.maker_bumped_at := now();
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.check_showcase() FROM PUBLIC, anon, authenticated;

-- A maker's own answers move their outside post up once in 7 days. Everyone else's always do.
CREATE OR REPLACE FUNCTION public.bump_topic_on_reply() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  own boolean;
  early boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT t.stage IN ('elsewhere', 'idea') AND t.author_id = NEW.author_id AND NOT public.current_user_is_staff(),
           COALESCE(t.maker_bumped_at, t.created_at) > now() - interval '7 days'
      INTO own, early FROM public.forum_topics t WHERE t.id = NEW.topic_id;
    own := COALESCE(own, false);
    UPDATE public.forum_topics t SET reply_count = t.reply_count + 1,
        last_activity_at = CASE WHEN own AND early THEN t.last_activity_at ELSE now() END,
        maker_bumped_at = CASE WHEN own AND NOT early THEN now() ELSE t.maker_bumped_at END
      WHERE t.id = NEW.topic_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.forum_topics SET reply_count = GREATEST(reply_count - 1, 0) WHERE id = OLD.topic_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END $$;

-- ── Who opened one, or tried its demo ────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.outside_opens (
  topic_id uuid NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  -- The player's number, or for a visitor a one-way code.
  who text NOT NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  opened boolean NOT NULL DEFAULT false,
  tried boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (topic_id, who)
);
CREATE INDEX IF NOT EXISTS outside_opens_user_idx ON public.outside_opens (user_id) WHERE user_id IS NOT NULL;
REVOKE ALL ON public.outside_opens FROM anon, authenticated;
GRANT ALL ON public.outside_opens TO service_role;
ALTER TABLE public.outside_opens ENABLE ROW LEVEL SECURITY;

-- ── Ratings ──────────────────────────────────────────────────────────────
ALTER TABLE public.game_ratings ADD COLUMN IF NOT EXISTS topic_id uuid REFERENCES public.forum_topics(id) ON DELETE CASCADE;
ALTER TABLE public.game_ratings DROP CONSTRAINT IF EXISTS game_ratings_about_one_game;
ALTER TABLE public.game_ratings ADD CONSTRAINT game_ratings_about_one_game CHECK (num_nonnulls(game_id, builtin_id, topic_id) = 1);
CREATE UNIQUE INDEX IF NOT EXISTS game_ratings_user_topic_key ON public.game_ratings (user_id, topic_id);
CREATE INDEX IF NOT EXISTS game_ratings_topic_idx ON public.game_ratings (topic_id) WHERE topic_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.check_game_rating() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  maker uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.id := OLD.id; NEW.user_id := OLD.user_id; NEW.game_id := OLD.game_id; NEW.builtin_id := OLD.builtin_id; NEW.topic_id := OLD.topic_id;
    NEW.created_at := OLD.created_at;
  ELSE
    NEW.created_at := now();
  END IF;
  NEW.updated_at := now();
  -- Someone who likes it after all takes back what went wrong.
  IF NEW.prisms > 2 THEN NEW.why := NULL; NEW.note := ''; END IF;
  IF me IS NULL OR NEW.builtin_id IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.topic_id IS NOT NULL THEN
    -- A game from elsewhere, or an idea once there is something to try.
    SELECT author_id INTO maker FROM public.forum_topics WHERE id = NEW.topic_id AND NOT is_hidden
      AND (stage = 'elsewhere' OR (stage = 'idea' AND (shared_game_id IS NOT NULL OR shared_piece_id IS NOT NULL OR shared_builtin_id IS NOT NULL OR shared_design IS NOT NULL)));
  ELSE
    SELECT author_id INTO maker FROM public.published_games WHERE id = NEW.game_id AND NOT is_hidden;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This isn''t here anymore.' USING ERRCODE = 'P0001';
  END IF;
  IF maker = me THEN
    RAISE EXCEPTION 'You can''t rate your own game.' USING ERRCODE = 'P0001';
  END IF;
  IF public.is_blocked_either(maker, me) THEN
    RAISE EXCEPTION 'You can''t rate this one.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.played_first() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  it text := COALESCE(NEW.game_id::text, NEW.builtin_id);
BEGIN
  IF me IS NOT NULL AND NEW.topic_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.outside_opens o WHERE o.topic_id = NEW.topic_id AND o.user_id = me) THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Open the game or try its demo first, then say how it was.' USING ERRCODE = 'P0001';
  END IF;
  IF me IS NULL
     OR NEW.builtin_id IN ('the-escape', 'the-road', 'the-gate', 'dungeon-raid', 'the-locked-hall', 'the-courtyard', 'the-doorkeepers', 'the-throne-room', 'the-roof')
     OR EXISTS (SELECT 1 FROM public.variant_plays v WHERE v.user_id = me AND v.variant_key = CASE WHEN NEW.game_id IS NULL THEN 'builtin:' ELSE 'published:' END || it)
     OR EXISTS (SELECT 1 FROM public.rate_limits r WHERE r.key = 'played:' || it || ':' || me)
     OR (NEW.game_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.matches m JOIN public.published_games g ON g.id = NEW.game_id AND g.name = m.design_name
           WHERE m.status = 'finished' AND me IN (m.host_id, m.guest_id)))
     OR (NEW.builtin_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.matches m WHERE m.status = 'finished' AND me IN (m.host_id, m.guest_id)
           AND m.design->>'builtin' = NEW.builtin_id)) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Play it first, then say how it was.' USING ERRCODE = 'P0001';
END $$;

CREATE OR REPLACE FUNCTION public.bump_game_rating() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  _game uuid := COALESCE(NEW.game_id, OLD.game_id);
  _ours text := COALESCE(NEW.builtin_id, OLD.builtin_id);
  _topic uuid := COALESCE(NEW.topic_id, OLD.topic_id);
BEGIN
  IF _topic IS NOT NULL THEN
    UPDATE public.forum_topics t SET rating_count = n.c, rating_sum = n.s
      FROM (SELECT count(*)::integer AS c, COALESCE(sum(prisms), 0)::integer AS s FROM public.game_ratings WHERE topic_id = _topic) n WHERE t.id = _topic;
  ELSIF _game IS NOT NULL THEN
    UPDATE public.published_games g SET rating_count = n.c, rating_sum = n.s
      FROM (SELECT count(*)::integer AS c, COALESCE(sum(prisms), 0)::integer AS s FROM public.game_ratings WHERE game_id = _game) n WHERE g.id = _game;
  ELSE
    UPDATE public.builtin_games g SET rating_count = n.c, rating_sum = n.s
      FROM (SELECT count(*)::integer AS c, COALESCE(sum(prisms), 0)::integer AS s FROM public.game_ratings WHERE builtin_id = _ours) n WHERE g.id = _ours;
  END IF;
  RETURN NULL;
END $$;

-- ── Founding makers: the first 60 days ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.showcase_special (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at >= starts_at)
);
REVOKE ALL ON public.showcase_special FROM anon, authenticated;
GRANT SELECT ON public.showcase_special TO anon, authenticated;
GRANT ALL ON public.showcase_special TO service_role;
ALTER TABLE public.showcase_special ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Everyone can see the dates" ON public.showcase_special;
CREATE POLICY "Everyone can see the dates" ON public.showcase_special FOR SELECT TO anon, authenticated USING (true);

-- ── How each card in the feed does, per day and without who ──────────────
CREATE TABLE IF NOT EXISTS public.feed_stats (
  day date NOT NULL DEFAULT current_date,
  item text NOT NULL CHECK (item ~ '^[A-Za-z0-9:_-]{1,120}$'),
  views integer NOT NULL DEFAULT 0,
  seconds integer NOT NULL DEFAULT 0,
  acts integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, item)
);
REVOKE ALL ON public.feed_stats FROM anon, authenticated;
GRANT ALL ON public.feed_stats TO service_role;
ALTER TABLE public.feed_stats ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.note_feed(_rows jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  INSERT INTO public.feed_stats AS f (item, views, seconds, acts)
    SELECT x.item, 1, LEAST(GREATEST(max(x.seconds), 0), 60), CASE WHEN bool_or(x.act) THEN 1 ELSE 0 END
      FROM jsonb_to_recordset(_rows) AS x(item text, seconds integer, act boolean)
      WHERE x.item ~ '^[A-Za-z0-9:_-]{1,120}$' GROUP BY x.item ORDER BY x.item
    ON CONFLICT (day, item) DO UPDATE SET views = f.views + 1, seconds = f.seconds + EXCLUDED.seconds, acts = f.acts + EXCLUDED.acts;
  DELETE FROM public.feed_stats WHERE day < current_date - 90;
END $$;
REVOKE EXECUTE ON FUNCTION public.note_feed(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.note_feed(jsonb) TO service_role;

-- The totals of some days, `_from` days ago up to `_to` days ago.
CREATE OR REPLACE FUNCTION public.feed_totals(_from integer DEFAULT 21, _to integer DEFAULT 0, _least integer DEFAULT 1)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT COALESCE(jsonb_object_agg(item, jsonb_build_array(v, s, a)), '{}'::jsonb) FROM (
    SELECT item, sum(views) AS v, sum(seconds) AS s, sum(acts) AS a FROM public.feed_stats
      WHERE day BETWEEN current_date - _from AND current_date - _to GROUP BY item HAVING sum(views) >= _least ORDER BY sum(views) DESC LIMIT 600) x
$$;
REVOKE EXECUTE ON FUNCTION public.feed_totals(integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.feed_totals(integer, integer, integer) TO service_role;
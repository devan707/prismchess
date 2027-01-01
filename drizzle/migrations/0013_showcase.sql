-- Showcase opens to everyone: games on Prism Chess, games on other sites, and ideas. Can run twice.

ALTER TABLE public.forum_topics
  ADD COLUMN IF NOT EXISTS stage text,
  ADD COLUMN IF NOT EXISTS outside_url text,
  ADD COLUMN IF NOT EXISTS outside_key text,
  ADD COLUMN IF NOT EXISTS made_by text,
  ADD COLUMN IF NOT EXISTS missing_rule text,
  ADD COLUMN IF NOT EXISTS test_question text,
  ADD COLUMN IF NOT EXISTS adaptation_note text;
COMMENT ON COLUMN public.forum_topics.stage IS 'In Showcase: here, elsewhere or idea. Null in every other section.';
COMMENT ON COLUMN public.forum_topics.outside_key IS 'What the post is about, cleaned up, so the same game is posted once a week. Never shown.';
CREATE INDEX IF NOT EXISTS forum_topics_outside_key_idx ON public.forum_topics (author_id, outside_key, created_at DESC) WHERE outside_key IS NOT NULL;
-- Where a game on Prism Chess was first made.
ALTER TABLE public.published_games ADD COLUMN IF NOT EXISTS original_url text;

-- A link to another site that is what it looks like, or an error that says what to do. src/lib/outside-link.ts has the same rules.
CREATE OR REPLACE FUNCTION public.outside_link(_url text) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
DECLARE
  u text := btrim(_url);
  host text := lower(substring(u from '^https://([^/?#]+)'));
BEGIN
  IF u IS NULL OR u = '' THEN RETURN NULL; END IF;
  IF length(u) > 500 OR u !~ '^https://[!-~]+$' OR strpos(u, chr(92)) > 0 OR u ~ '[<>"]' OR host IS NULL
     OR host !~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' OR host ~ '(^|\.)xn--' THEN
    RAISE EXCEPTION 'That link doesn''t look right. Copy it from the address bar. It should start with https://' USING ERRCODE = 'P0001';
  END IF;
  IF host ~ '(^|\.)prismchess\.app$' THEN
    RAISE EXCEPTION 'That''s a page on Prism Chess. Pick "On Prism Chess" and choose the game instead.' USING ERRCODE = 'P0001';
  END IF;
  RETURN u;
END $$;
REVOKE EXECUTE ON FUNCTION public.outside_link(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.outside_link(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_original() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  NEW.original_url := public.outside_link(NEW.original_url);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.check_original() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS check_original ON public.published_games;
CREATE TRIGGER check_original BEFORE INSERT OR UPDATE OF original_url ON public.published_games FOR EACH ROW EXECUTE FUNCTION public.check_original();

INSERT INTO public.use_limits (what, most, seconds)
  SELECT 'showcase from elsewhere', 2, 86400 WHERE NOT EXISTS (SELECT 1 FROM public.use_limits WHERE what = 'showcase from elsewhere');

-- What a Showcase post must have, and how often. Runs after check_forum_post, which settles the section.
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
    -- The same page with another ending is the same game.
    NEW.outside_key := COALESCE(
      rtrim(regexp_replace(lower(regexp_replace(NEW.outside_url, '[?#].*$', '')), '^https://(www\.)?', ''), '/'),
      NEW.shared_game_id::text, NEW.shared_piece_id::text, NEW.shared_builtin_id, 'idea:' || lower(btrim(NEW.title)));
    IF me IS NOT NULL AND NOT public.current_user_is_staff() THEN
      IF EXISTS (SELECT 1 FROM public.forum_topics t WHERE t.author_id = NEW.author_id AND t.id <> NEW.id AND t.outside_key = NEW.outside_key AND t.created_at > now() - interval '7 days') THEN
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
     AND OLD.shared_game_id IS NULL AND OLD.shared_piece_id IS NULL AND OLD.shared_builtin_id IS NULL AND OLD.shared_design IS NULL THEN
    NEW.last_activity_at := now();
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.check_showcase() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS check_showcase ON public.forum_topics;
CREATE TRIGGER check_showcase BEFORE INSERT OR UPDATE ON public.forum_topics FOR EACH ROW EXECUTE FUNCTION public.check_showcase();
DROP TRIGGER IF EXISTS no_slurs_showcase ON public.forum_topics;
CREATE TRIGGER no_slurs_showcase BEFORE INSERT OR UPDATE OF made_by, missing_rule, test_question, adaptation_note, outside_url ON public.forum_topics
  FOR EACH ROW EXECUTE FUNCTION public.no_slurs('made_by', 'missing_rule', 'test_question', 'adaptation_note', 'outside_url');

-- Players can post in Showcase now.
CREATE OR REPLACE FUNCTION public.check_forum_post()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN NEW.edited_at := NULL;
  ELSIF NEW.body IS DISTINCT FROM OLD.body THEN NEW.edited_at := now();
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'moderator'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'forum_topics' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now(); NEW.last_activity_at := now();
      NEW.is_pinned := false; NEW.is_featured := false; NEW.is_announcement := false;
      NEW.category := CASE WHEN NEW.category IN ('dark-prism', 'help', 'showcase') THEN NEW.category END; NEW.update_kind := NULL; NEW.pictures := '[]'::jsonb;
      NEW.like_count := 0; NEW.reply_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.last_activity_at := OLD.last_activity_at;
      NEW.is_pinned := OLD.is_pinned; NEW.is_featured := OLD.is_featured; NEW.is_announcement := OLD.is_announcement;
      NEW.category := OLD.category; NEW.update_kind := OLD.update_kind; NEW.pictures := OLD.pictures;
      NEW.like_count := OLD.like_count; NEW.reply_count := OLD.reply_count;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now(); NEW.like_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.like_count := OLD.like_count; NEW.topic_id := OLD.topic_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- What someone without an account reads has the same in it.
CREATE OR REPLACE FUNCTION public.public_forum_topics(_category text DEFAULT NULL::text, _offset integer DEFAULT 0, _limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(jsonb_agg(row ORDER BY n), '[]'::jsonb) FROM (
    SELECT row_number() OVER (ORDER BY t.is_pinned DESC, t.last_activity_at DESC, t.id) AS n,
      jsonb_build_object(
        'id', t.id, 'title', public.blank_emails(t.title), 'body', left(public.blank_emails(t.body), 600),
        'author_name', public.forum_author_name(t.author_id),
        'reply_count', (SELECT count(*) FROM public.forum_replies r
                        WHERE r.topic_id = t.id AND NOT public.forum_post_reported('forum_reply', r.id)),
        'like_count', t.like_count, 'last_activity_at', t.last_activity_at,
        'is_pinned', t.is_pinned, 'is_featured', t.is_featured, 'is_announcement', t.is_announcement,
        'category', t.category, 'stage', t.stage, 'outside_url', t.outside_url, 'made_by', public.blank_emails(t.made_by), 'missing_rule', public.blank_emails(t.missing_rule),
        'test_question', public.blank_emails(t.test_question), 'adaptation_note', public.blank_emails(t.adaptation_note), 'playable', (t.shared_game_id IS NOT NULL OR t.shared_piece_id IS NOT NULL OR t.shared_builtin_id IS NOT NULL OR t.shared_design IS NOT NULL),
        'update_kind', t.update_kind, 'shared_builtin_id', t.shared_builtin_id,
        'shared_design_name', public.blank_emails(COALESCE(t.shared_design_name,
          (SELECT g.name FROM public.published_games g WHERE g.id = t.shared_game_id AND NOT g.is_hidden),
          t.shared_position->'meta'->>'name'))) AS row
    FROM public.forum_topics t
    WHERE NOT public.forum_post_reported('forum_topic', t.id)
      AND CASE WHEN _category IS NULL THEN t.category IS DISTINCT FROM 'updates' WHEN _category = 'showcase-here' THEN t.category = 'showcase' AND (t.shared_game_id IS NOT NULL OR t.shared_piece_id IS NOT NULL OR t.shared_builtin_id IS NOT NULL OR t.shared_design IS NOT NULL)
               WHEN _category = 'showcase-test' THEN t.category = 'showcase' AND t.test_question IS NOT NULL
               ELSE t.category = _category END
    ORDER BY t.is_pinned DESC, t.last_activity_at DESC, t.id
    LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0)
  ) x
$function$;

CREATE OR REPLACE FUNCTION public.public_forum_topic(_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'id', t.id, 'title', public.blank_emails(t.title), 'body', public.blank_emails(t.body), 'pictures', t.pictures,
    'author_name', public.forum_author_name(t.author_id),
    'created_at', t.created_at, 'edited', t.edited_at IS NOT NULL, 'like_count', t.like_count,
    'is_featured', t.is_featured, 'category', t.category, 'stage', t.stage, 'outside_url', t.outside_url, 'made_by', public.blank_emails(t.made_by), 'missing_rule', public.blank_emails(t.missing_rule),
        'test_question', public.blank_emails(t.test_question), 'adaptation_note', public.blank_emails(t.adaptation_note), 'playable', (t.shared_game_id IS NOT NULL OR t.shared_piece_id IS NOT NULL OR t.shared_builtin_id IS NOT NULL OR t.shared_design IS NOT NULL), 'update_kind', t.update_kind, 'shared_design_name', public.blank_emails(t.shared_design_name),
    'shared_game_id', t.shared_game_id, 'shared_builtin_id', t.shared_builtin_id, 'shared_piece_id', t.shared_piece_id,
    'board', t.shared_position->'meta', 'reaction_counts', t.reaction_counts,
    -- Only a piece that is public now. Its own page shows the rest.
    'shared_piece', (SELECT jsonb_build_object('slug', p.slug, 'name', p.name) FROM public.custom_pieces p
                     WHERE p.id = t.shared_piece_id AND p.visibility = 'public' AND NOT p.is_hidden),
    'replies', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'body', public.blank_emails(r.body), 'author_name', public.forum_author_name(r.author_id), 'npc', public.is_npc(r.author_id),
        'shared_game_id', r.shared_game_id, 'shared_piece_id', r.shared_piece_id, 'shared_builtin_id', r.shared_builtin_id,
        'under', r.under, 'reaction_counts', r.reaction_counts,
        'created_at', r.created_at, 'edited', r.edited_at IS NOT NULL, 'like_count', r.like_count) ORDER BY r.created_at)
      FROM (SELECT * FROM public.forum_replies WHERE topic_id = t.id ORDER BY created_at LIMIT 1000) r
      WHERE NOT public.forum_post_reported('forum_reply', r.id)), '[]'::jsonb))
  FROM public.forum_topics t
  WHERE t.id = _id AND NOT public.forum_post_reported('forum_topic', t.id)
$function$;

-- The Community feed: a board from a game that goes with a post, reactions beside the heart,
-- and replies to replies. Only adds. The version before this one works with it, and ignores it.
-- Uses rules that live only in the database, not in this folder: current_user_suspended,
-- keep_to_limits and the use_limits table (the going-live notes say where).

-- ── A board in a post ────────────────────────────────────────────────────
-- {meta: {name, rows, cols, puzzle}, design, moves}. The game's own server writes it, from a
-- finished game of the player who posts. A list reads only the meta part.
ALTER TABLE public.forum_topics
  ADD COLUMN IF NOT EXISTS shared_position jsonb,
  -- How many of each reaction: {"clap": 2}. A heart stays in like_count.
  ADD COLUMN IF NOT EXISTS reaction_counts jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.forum_topics DROP CONSTRAINT IF EXISTS forum_topics_position_size;
ALTER TABLE public.forum_topics ADD CONSTRAINT forum_topics_position_size
  CHECK (shared_position IS NULL OR octet_length(shared_position::text) <= 600000);
-- A title and a board can say it all.
ALTER TABLE public.forum_topics DROP CONSTRAINT IF EXISTS forum_topics_body_check;
ALTER TABLE public.forum_topics ADD CONSTRAINT forum_topics_body_check CHECK (length(body) <= 8000);
-- The feed reads topics by when something last happened in them, without the pinned ones.
CREATE INDEX IF NOT EXISTS forum_topics_feed_idx ON public.forum_topics (last_activity_at DESC) WHERE NOT is_pinned AND NOT is_hidden;

-- ── Replies to replies ───────────────────────────────────────────────────
-- The replies this one stands under, from the top down. Two at most, so a talk is three deep.
-- Not a reference: when a reply is deleted, its words are gone, and the answers under it stay.
ALTER TABLE public.forum_replies
  ADD COLUMN IF NOT EXISTS under uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS reaction_counts jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.forum_replies DROP CONSTRAINT IF EXISTS forum_replies_three_deep;
ALTER TABLE public.forum_replies ADD CONSTRAINT forum_replies_three_deep CHECK (cardinality(under) <= 2);

-- What a player, or staff, can't write themselves.
CREATE OR REPLACE FUNCTION public.keep_feed_columns()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.reaction_counts := '{}'::jsonb; ELSE NEW.reaction_counts := OLD.reaction_counts; END IF;
  IF TG_TABLE_NAME = 'forum_topics' THEN
    IF TG_OP = 'INSERT' THEN NEW.shared_position := NULL; ELSE NEW.shared_position := OLD.shared_position; END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.under := OLD.under;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS keep_feed_columns ON public.forum_topics;
CREATE TRIGGER keep_feed_columns BEFORE INSERT OR UPDATE ON public.forum_topics
  FOR EACH ROW EXECUTE FUNCTION public.keep_feed_columns();
DROP TRIGGER IF EXISTS keep_feed_columns ON public.forum_replies;
CREATE TRIGGER keep_feed_columns BEFORE INSERT OR UPDATE ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.keep_feed_columns();

-- A new reply names only the one it answers. Where that puts it is worked out here.
CREATE OR REPLACE FUNCTION public.place_reply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  answered public.forum_replies;
BEGIN
  IF cardinality(NEW.under) = 0 THEN RETURN NEW; END IF;
  SELECT * INTO answered FROM public.forum_replies WHERE id = NEW.under[cardinality(NEW.under)] AND topic_id = NEW.topic_id;
  IF answered.id IS NULL OR (me IS NOT NULL AND answered.is_hidden) THEN
    RAISE EXCEPTION 'That reply isn''t here anymore.' USING ERRCODE = 'P0001';
  END IF;
  IF me IS NOT NULL AND answered.author_id <> me AND public.is_blocked_either(answered.author_id, me) THEN
    RAISE EXCEPTION 'You can''t answer this one.' USING ERRCODE = 'P0001';
  END IF;
  -- An answer to one at the third step stands beside it.
  NEW.under := CASE WHEN cardinality(answered.under) >= 2 THEN answered.under ELSE answered.under || answered.id END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.place_reply() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS place_reply ON public.forum_replies;
CREATE TRIGGER place_reply BEFORE INSERT ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.place_reply();

-- ── Reactions ────────────────────────────────────────────────────────────
-- Four of them, all kind. src/lib/reactions.ts has the same list.
CREATE TABLE IF NOT EXISTS public.forum_reactions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  topic_id uuid REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL CHECK (code IN ('clap', 'fire', 'think', 'wow')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(topic_id, reply_id) = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS forum_reactions_topic_once ON public.forum_reactions (topic_id, user_id, code) WHERE topic_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS forum_reactions_reply_once ON public.forum_reactions (reply_id, user_id, code) WHERE reply_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS forum_reactions_user_idx ON public.forum_reactions (user_id);

-- Who reacted is only for the player themself. Everyone else sees the number.
ALTER TABLE public.forum_reactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.forum_reactions FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.forum_reactions TO authenticated;
GRANT ALL ON public.forum_reactions TO service_role;
DROP POLICY IF EXISTS "Own reactions" ON public.forum_reactions;
CREATE POLICY "Own reactions" ON public.forum_reactions FOR SELECT TO authenticated USING (user_id = auth.uid());
-- Only to a post they can see: the inner reads follow the reader's own rules.
DROP POLICY IF EXISTS "React as yourself" ON public.forum_reactions;
CREATE POLICY "React as yourself" ON public.forum_reactions FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid()
  AND (topic_id IS NULL OR EXISTS (SELECT 1 FROM public.forum_topics t WHERE t.id = topic_id))
  AND (reply_id IS NULL OR EXISTS (SELECT 1 FROM public.forum_replies r WHERE r.id = reply_id)));
DROP POLICY IF EXISTS "Take back your reaction" ON public.forum_reactions;
CREATE POLICY "Take back your reaction" ON public.forum_reactions FOR DELETE TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Guests cannot insert" ON public.forum_reactions;
CREATE POLICY "Guests cannot insert" ON public.forum_reactions AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_guest());
DROP POLICY IF EXISTS "Terms come first" ON public.forum_reactions;
CREATE POLICY "Terms come first" ON public.forum_reactions AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.has_accepted_terms());
DROP POLICY IF EXISTS "Not while suspended" ON public.forum_reactions;
CREATE POLICY "Not while suspended" ON public.forum_reactions AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.current_user_suspended());
DROP TRIGGER IF EXISTS keep_to_limits ON public.forum_reactions;
CREATE TRIGGER keep_to_limits BEFORE INSERT ON public.forum_reactions
  FOR EACH ROW EXECUTE FUNCTION public.keep_to_limits('user_id');

CREATE OR REPLACE FUNCTION public.count_reactions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  topic uuid := COALESCE(NEW.topic_id, OLD.topic_id);
  reply uuid := COALESCE(NEW.reply_id, OLD.reply_id);
  counts jsonb;
BEGIN
  -- One at a time for each post, so two taps in the same moment both count.
  IF topic IS NOT NULL THEN PERFORM 1 FROM public.forum_topics WHERE id = topic FOR UPDATE;
  ELSE PERFORM 1 FROM public.forum_replies WHERE id = reply FOR UPDATE; END IF;
  SELECT COALESCE(jsonb_object_agg(code, n), '{}'::jsonb) INTO counts FROM (
    SELECT code, count(*) AS n FROM public.forum_reactions
    WHERE CASE WHEN topic IS NOT NULL THEN topic_id = topic ELSE reply_id = reply END GROUP BY code) c;
  IF topic IS NOT NULL THEN UPDATE public.forum_topics SET reaction_counts = counts WHERE id = topic;
  ELSE UPDATE public.forum_replies SET reaction_counts = counts WHERE id = reply; END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.count_reactions() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS count_reactions ON public.forum_reactions;
CREATE TRIGGER count_reactions AFTER INSERT OR DELETE ON public.forum_reactions
  FOR EACH ROW EXECUTE FUNCTION public.count_reactions();

-- ── What a visitor reads ─────────────────────────────────────────────────
-- As before, now with the board's name and size, the reactions, and what each reply stands under.
CREATE OR REPLACE FUNCTION public.public_forum_topic(_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', t.id, 'title', public.blank_emails(t.title), 'body', public.blank_emails(t.body), 'pictures', t.pictures,
    'author_name', public.forum_author_name(t.author_id),
    'created_at', t.created_at, 'edited', t.edited_at IS NOT NULL, 'like_count', t.like_count,
    'is_featured', t.is_featured, 'update_kind', t.update_kind, 'shared_design_name', public.blank_emails(t.shared_design_name),
    'shared_game_id', t.shared_game_id, 'shared_builtin_id', t.shared_builtin_id, 'shared_piece_id', t.shared_piece_id,
    'board', t.shared_position->'meta', 'reaction_counts', t.reaction_counts,
    -- Only a piece that is public now. Its own page shows the rest.
    'shared_piece', (SELECT jsonb_build_object('slug', p.slug, 'name', p.name) FROM public.custom_pieces p
                     WHERE p.id = t.shared_piece_id AND p.visibility = 'public' AND NOT p.is_hidden),
    'replies', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'body', public.blank_emails(r.body), 'author_name', public.forum_author_name(r.author_id),
        'shared_game_id', r.shared_game_id, 'shared_piece_id', r.shared_piece_id, 'shared_builtin_id', r.shared_builtin_id,
        'under', r.under, 'reaction_counts', r.reaction_counts,
        'created_at', r.created_at, 'edited', r.edited_at IS NOT NULL, 'like_count', r.like_count) ORDER BY r.created_at)
      FROM (SELECT * FROM public.forum_replies WHERE topic_id = t.id ORDER BY created_at LIMIT 1000) r
      WHERE NOT public.forum_post_reported('forum_reply', r.id)), '[]'::jsonb))
  FROM public.forum_topics t
  WHERE t.id = _id AND NOT public.forum_post_reported('forum_topic', t.id)
$$;
REVOKE ALL ON FUNCTION public.public_forum_topic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_forum_topic(uuid) TO anon, authenticated, service_role;

-- The list says which game a board comes from too.
CREATE OR REPLACE FUNCTION public.public_forum_topics(_category text DEFAULT NULL, _offset int DEFAULT 0, _limit int DEFAULT 20)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(row ORDER BY n), '[]'::jsonb) FROM (
    SELECT row_number() OVER (ORDER BY t.is_pinned DESC, t.last_activity_at DESC, t.id) AS n,
      jsonb_build_object(
        'id', t.id, 'title', public.blank_emails(t.title), 'body', left(public.blank_emails(t.body), 600),
        'author_name', public.forum_author_name(t.author_id),
        'reply_count', (SELECT count(*) FROM public.forum_replies r
                        WHERE r.topic_id = t.id AND NOT public.forum_post_reported('forum_reply', r.id)),
        'like_count', t.like_count, 'last_activity_at', t.last_activity_at,
        'is_pinned', t.is_pinned, 'is_featured', t.is_featured, 'is_announcement', t.is_announcement,
        'update_kind', t.update_kind, 'shared_builtin_id', t.shared_builtin_id,
        'shared_design_name', public.blank_emails(COALESCE(t.shared_design_name,
          (SELECT g.name FROM public.published_games g WHERE g.id = t.shared_game_id AND NOT g.is_hidden),
          t.shared_position->'meta'->>'name'))) AS row
    FROM public.forum_topics t
    WHERE NOT public.forum_post_reported('forum_topic', t.id)
      AND CASE WHEN _category IS NULL THEN t.category IS DISTINCT FROM 'updates' ELSE t.category = _category END
    ORDER BY t.is_pinned DESC, t.last_activity_at DESC, t.id
    LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0)
  ) x
$$;
REVOKE ALL ON FUNCTION public.public_forum_topics(text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_forum_topics(text, int, int) TO anon, authenticated, service_role;

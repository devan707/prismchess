-- Games and pieces as posts: likes, comments with replies, and plays for every game and
-- piece, and games and pieces shared in the forum by reference.
-- Only adds. The version before this one works with it, and ignores it.
-- Uses rules that live only in the database, not in this folder: current_user_is_staff,
-- current_user_suspended, keep_to_limits and the use_limits table (the going-live notes say where).

-- ── The built-in games ───────────────────────────────────────────────────
-- Their boards live in the code (src/game/library.ts). This is only what players did with them.
-- A new built-in game needs its row here: tests/social-rules.test.ts checks that.
CREATE TABLE IF NOT EXISTS public.builtin_games (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,60}$'),
  like_count integer NOT NULL DEFAULT 0,
  comment_count integer NOT NULL DEFAULT 0,
  play_count integer NOT NULL DEFAULT 0
);
ALTER TABLE public.builtin_games ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.builtin_games FROM anon, authenticated;
GRANT SELECT ON public.builtin_games TO anon, authenticated;
GRANT ALL ON public.builtin_games TO service_role;
DROP POLICY IF EXISTS "Built-in games are public" ON public.builtin_games;
CREATE POLICY "Built-in games are public" ON public.builtin_games FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.builtin_games (id) VALUES
  ('classic-8'), ('mini-6'), ('knights-5'), ('menagerie-8'), ('grand-menagerie-12'), ('house-of-mirrors-8'), ('lone-king-8')
ON CONFLICT (id) DO NOTHING;

-- ── Counters and the maker's switch ──────────────────────────────────────
ALTER TABLE public.published_games
  ADD COLUMN IF NOT EXISTS play_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS comments_off boolean NOT NULL DEFAULT false;
ALTER TABLE public.custom_pieces
  ADD COLUMN IF NOT EXISTS comment_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS comments_off boolean NOT NULL DEFAULT false;

-- The new counters are ours. A player's own update keeps the old value, as for the older ones.
CREATE OR REPLACE FUNCTION public.keep_social_counts()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'published_games' THEN
    IF TG_OP = 'INSERT' THEN NEW.play_count := 0; ELSE NEW.play_count := OLD.play_count; END IF;
  ELSIF TG_TABLE_NAME = 'custom_pieces' THEN
    IF TG_OP = 'INSERT' THEN NEW.comment_count := 0; ELSE NEW.comment_count := OLD.comment_count; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS keep_social_counts ON public.published_games;
CREATE TRIGGER keep_social_counts BEFORE INSERT OR UPDATE ON public.published_games
  FOR EACH ROW EXECUTE FUNCTION public.keep_social_counts();
DROP TRIGGER IF EXISTS keep_social_counts ON public.custom_pieces;
CREATE TRIGGER keep_social_counts BEFORE INSERT OR UPDATE ON public.custom_pieces
  FOR EACH ROW EXECUTE FUNCTION public.keep_social_counts();

-- ── Comments on pieces and built-in games, and replies ───────────────────
-- The same table as the comments on shared games, so every rule on it (guests, terms, hidden
-- posts, reports, words, limits) holds for the new places too.
ALTER TABLE public.game_comments ALTER COLUMN game_id DROP NOT NULL;
ALTER TABLE public.game_comments
  ADD COLUMN IF NOT EXISTS piece_id uuid REFERENCES public.custom_pieces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS builtin_id text REFERENCES public.builtin_games(id) ON DELETE CASCADE,
  -- The comment being answered. parent_id is the one at the top of its thread.
  ADD COLUMN IF NOT EXISTS reply_to uuid REFERENCES public.game_comments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS like_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.game_comments DROP CONSTRAINT IF EXISTS game_comments_about_one_thing;
ALTER TABLE public.game_comments ADD CONSTRAINT game_comments_about_one_thing
  CHECK (num_nonnulls(game_id, piece_id, builtin_id) = 1);
CREATE INDEX IF NOT EXISTS game_comments_piece_idx ON public.game_comments (piece_id, created_at DESC) WHERE piece_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS game_comments_builtin_idx ON public.game_comments (builtin_id, created_at DESC) WHERE builtin_id IS NOT NULL;

-- What a player can't choose about their own comment. Editing one changes its words only.
CREATE OR REPLACE FUNCTION public.keep_comment_columns()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.like_count := 0; NEW.created_at := now();
  ELSE
    NEW.like_count := OLD.like_count; NEW.created_at := OLD.created_at; NEW.author_id := OLD.author_id;
    NEW.game_id := OLD.game_id; NEW.piece_id := OLD.piece_id; NEW.builtin_id := OLD.builtin_id;
    NEW.parent_id := OLD.parent_id; NEW.reply_to := OLD.reply_to;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS aa_keep_comment_columns ON public.game_comments;
CREATE TRIGGER aa_keep_comment_columns BEFORE INSERT OR UPDATE ON public.game_comments
  FOR EACH ROW EXECUTE FUNCTION public.keep_comment_columns();

-- Where a comment may go.
CREATE OR REPLACE FUNCTION public.check_comment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  top public.game_comments;
  answered public.game_comments;
  maker uuid;
  off boolean;
BEGIN
  IF NEW.parent_id IS NULL THEN
    NEW.reply_to := NULL;
  ELSE
    SELECT * INTO top FROM public.game_comments WHERE id = NEW.parent_id;
    -- One level of replies: an answer to an answer belongs to the comment at the top.
    IF top.parent_id IS NOT NULL THEN
      NEW.reply_to := COALESCE(NEW.reply_to, top.id);
      NEW.parent_id := top.parent_id;
      SELECT * INTO top FROM public.game_comments WHERE id = NEW.parent_id;
    END IF;
    NEW.reply_to := COALESCE(NEW.reply_to, NEW.parent_id);
    SELECT * INTO answered FROM public.game_comments WHERE id = NEW.reply_to;
    IF top.id IS NULL OR answered.id IS NULL OR COALESCE(answered.parent_id, answered.id) <> top.id
       OR top.game_id IS DISTINCT FROM NEW.game_id OR top.piece_id IS DISTINCT FROM NEW.piece_id
       OR top.builtin_id IS DISTINCT FROM NEW.builtin_id
       OR (me IS NOT NULL AND (top.is_hidden OR answered.is_hidden)) THEN
      RAISE EXCEPTION 'That comment isn''t here anymore.' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF me IS NULL THEN RETURN NEW; END IF;  -- the game's own server

  IF NEW.game_id IS NOT NULL THEN
    SELECT author_id, comments_off INTO maker, off FROM public.published_games
      WHERE id = NEW.game_id AND (NOT is_hidden OR author_id = me OR public.current_user_is_staff());
  ELSIF NEW.piece_id IS NOT NULL THEN
    SELECT author_id, comments_off INTO maker, off FROM public.custom_pieces
      WHERE id = NEW.piece_id AND visibility = 'public' AND (NOT is_hidden OR author_id = me OR public.current_user_is_staff());
  ELSE
    off := false;
  END IF;
  IF off IS NULL THEN
    RAISE EXCEPTION 'This isn''t here anymore.' USING ERRCODE = 'P0001';
  END IF;
  IF off THEN
    RAISE EXCEPTION 'Comments are turned off here.' USING ERRCODE = 'P0001';
  END IF;
  IF (maker IS NOT NULL AND maker <> me AND public.is_blocked_either(maker, me))
     OR (answered.author_id IS NOT NULL AND answered.author_id <> me AND public.is_blocked_either(answered.author_id, me)) THEN
    RAISE EXCEPTION 'You can''t comment here.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.check_comment() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS ab_check_comment ON public.game_comments;
CREATE TRIGGER ab_check_comment BEFORE INSERT ON public.game_comments
  FOR EACH ROW EXECUTE FUNCTION public.check_comment();

-- The number on a card is what a visitor would find when they open the comments.
CREATE OR REPLACE FUNCTION public.count_comments(_game uuid, _piece uuid, _builtin text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.game_comments c
    LEFT JOIN public.game_comments top ON top.id = c.parent_id
    WHERE NOT c.is_hidden AND NOT COALESCE(top.is_hidden, false)
      AND CASE WHEN _game IS NOT NULL THEN c.game_id = _game WHEN _piece IS NOT NULL THEN c.piece_id = _piece ELSE c.builtin_id = _builtin END;
  IF _game IS NOT NULL THEN UPDATE public.published_games SET comment_count = n WHERE id = _game AND comment_count <> n;
  ELSIF _piece IS NOT NULL THEN UPDATE public.custom_pieces SET comment_count = n WHERE id = _piece AND comment_count <> n;
  ELSE UPDATE public.builtin_games SET comment_count = n WHERE id = _builtin AND comment_count <> n;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.count_comments(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.bump_game_comment_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.count_comments(OLD.game_id, OLD.piece_id, OLD.builtin_id);
  ELSE
    PERFORM public.count_comments(NEW.game_id, NEW.piece_id, NEW.builtin_id);
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS game_comments_bump_hidden ON public.game_comments;
CREATE TRIGGER game_comments_bump_hidden AFTER UPDATE OF is_hidden ON public.game_comments
  FOR EACH ROW WHEN (OLD.is_hidden IS DISTINCT FROM NEW.is_hidden) EXECUTE FUNCTION public.bump_game_comment_count();

-- ── Likes on comments and built-in games ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.comment_likes (
  comment_id uuid NOT NULL REFERENCES public.game_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, user_id)
);
CREATE INDEX IF NOT EXISTS comment_likes_user_idx ON public.comment_likes (user_id);
CREATE TABLE IF NOT EXISTS public.builtin_likes (
  builtin_id text NOT NULL REFERENCES public.builtin_games(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (builtin_id, user_id)
);
CREATE INDEX IF NOT EXISTS builtin_likes_user_idx ON public.builtin_likes (user_id);

CREATE OR REPLACE FUNCTION public.bump_comment_like_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE it uuid := COALESCE(NEW.comment_id, OLD.comment_id);
BEGIN
  UPDATE public.game_comments SET like_count = (SELECT count(*) FROM public.comment_likes WHERE comment_id = it) WHERE id = it;
  RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION public.bump_builtin_like_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE it text := COALESCE(NEW.builtin_id, OLD.builtin_id);
BEGIN
  UPDATE public.builtin_games SET like_count = (SELECT count(*) FROM public.builtin_likes WHERE builtin_id = it) WHERE id = it;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.bump_comment_like_count(), public.bump_builtin_like_count() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS comment_likes_bump ON public.comment_likes;
CREATE TRIGGER comment_likes_bump AFTER INSERT OR DELETE ON public.comment_likes
  FOR EACH ROW EXECUTE FUNCTION public.bump_comment_like_count();
DROP TRIGGER IF EXISTS builtin_likes_bump ON public.builtin_likes;
CREATE TRIGGER builtin_likes_bump AFTER INSERT OR DELETE ON public.builtin_likes
  FOR EACH ROW EXECUTE FUNCTION public.bump_builtin_like_count();

-- Who liked what is only for the player themself. Everyone else sees the number.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['comment_likes', 'builtin_likes'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS "Own likes" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Own likes" ON public.%I FOR SELECT TO authenticated USING (user_id = auth.uid())', t);
    EXECUTE format('DROP POLICY IF EXISTS "Like as yourself" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Like as yourself" ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid())', t);
    EXECUTE format('DROP POLICY IF EXISTS "Take back your like" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Take back your like" ON public.%I FOR DELETE TO authenticated USING (user_id = auth.uid())', t);
    EXECUTE format('DROP POLICY IF EXISTS "Guests cannot insert" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Guests cannot insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_guest())', t);
    EXECUTE format('DROP POLICY IF EXISTS "Terms come first" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Terms come first" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.has_accepted_terms())', t);
    EXECUTE format('DROP POLICY IF EXISTS "Not while suspended" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Not while suspended" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.current_user_suspended())', t);
    EXECUTE format('DROP TRIGGER IF EXISTS keep_to_limits ON public.%I', t);
    EXECUTE format('CREATE TRIGGER keep_to_limits BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.keep_to_limits(''user_id'')', t);
  END LOOP;
END $$;

-- ── Plays ────────────────────────────────────────────────────────────────
-- One number everywhere: games in which someone made a move, visitors included. A maker's games
-- with their own work don't count, nor staff games with a built-in one, and one person can add
-- only a few a day. `_who` is the player, or a one-way mark for a visitor.
CREATE OR REPLACE FUNCTION public.count_play(_who text, _player uuid, _game_id uuid, _builtin_id text, _piece_def_ids text[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  what text := COALESCE(_game_id::text, _builtin_id, md5(array_to_string(_piece_def_ids, ',')));
BEGIN
  IF NOT public.take_rate_limit('played:' || what || ':' || _who, 5, 86400) THEN RETURN; END IF;
  UPDATE public.published_games SET play_count = play_count + 1
    WHERE id = _game_id AND NOT is_hidden AND author_id IS DISTINCT FROM _player;
  UPDATE public.builtin_games SET play_count = play_count + 1
    WHERE id = _builtin_id AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _player AND r.role IN ('admin', 'moderator'));
  UPDATE public.custom_pieces SET play_count = play_count + 1
    WHERE def->>'id' = ANY (_piece_def_ids) AND visibility = 'public' AND NOT is_hidden AND author_id IS DISTINCT FROM _player;
END $$;
REVOKE ALL ON FUNCTION public.count_play(text, uuid, uuid, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_play(text, uuid, uuid, text, text[]) TO service_role;

-- Where the number starts: what was counted before by the same rule. Two older counts overlap,
-- so the higher one is used and never the sum.
UPDATE public.published_games g SET play_count = n.plays
  FROM (
    SELECT g2.id, GREATEST(
      COALESCE((SELECT sum(v.plays) FROM public.variant_plays v WHERE v.variant_key = 'published:' || g2.id AND v.user_id <> g2.author_id), 0),
      COALESCE((SELECT c.plays FROM public.creation_plays c WHERE c.kind = 'game' AND c.item_id = g2.id), 0))::integer AS plays
    FROM public.published_games g2
  ) n WHERE n.id = g.id AND g.play_count = 0 AND n.plays > 0;
UPDATE public.builtin_games b SET play_count = n.plays
  FROM (
    SELECT substr(v.variant_key, 9) AS id, sum(v.plays)::integer AS plays FROM public.variant_plays v
    WHERE v.variant_key LIKE 'builtin:%'
      AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = v.user_id AND r.role IN ('admin', 'moderator'))
    GROUP BY 1
  ) n WHERE n.id = b.id AND b.play_count = 0;
UPDATE public.custom_pieces p SET play_count = c.plays
  FROM public.creation_plays c WHERE c.kind = 'piece' AND c.item_id = p.id AND p.play_count = 0 AND c.plays > 0;

-- ── Shared in the forum ──────────────────────────────────────────────────
-- By reference, so the card is always the game as it is now, and goes away with it.
ALTER TABLE public.forum_topics
  ADD COLUMN IF NOT EXISTS shared_game_id uuid REFERENCES public.published_games(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS shared_builtin_id text REFERENCES public.builtin_games(id) ON DELETE SET NULL;
ALTER TABLE public.forum_replies
  ADD COLUMN IF NOT EXISTS shared_game_id uuid REFERENCES public.published_games(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS shared_piece_id uuid REFERENCES public.custom_pieces(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS shared_builtin_id text REFERENCES public.builtin_games(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS forum_topics_shared_game_idx ON public.forum_topics (shared_game_id) WHERE shared_game_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS forum_replies_shared_idx ON public.forum_replies (topic_id) WHERE num_nonnulls(shared_game_id, shared_piece_id, shared_builtin_id) > 0;

CREATE OR REPLACE FUNCTION public.check_shared()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  it text := COALESCE(NEW.shared_game_id::text, NEW.shared_piece_id::text, NEW.shared_builtin_id);
  r record;
BEGIN
  IF num_nonnulls(NEW.shared_game_id, NEW.shared_piece_id, NEW.shared_builtin_id) > 1 THEN
    RAISE EXCEPTION 'Share one thing at a time.' USING ERRCODE = 'P0001';
  END IF;
  IF it IS NULL OR me IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.shared_game_id IS NOT DISTINCT FROM OLD.shared_game_id
     AND NEW.shared_piece_id IS NOT DISTINCT FROM OLD.shared_piece_id AND NEW.shared_builtin_id IS NOT DISTINCT FROM OLD.shared_builtin_id THEN
    RETURN NEW;
  END IF;
  -- Only what everyone can open. (A piece's own topic was made here before with the same rule in the code.)
  IF (NEW.shared_game_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.published_games WHERE id = NEW.shared_game_id AND NOT is_hidden))
     OR (NEW.shared_piece_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.custom_pieces WHERE id = NEW.shared_piece_id AND visibility = 'public' AND NOT is_hidden)) THEN
    RAISE EXCEPTION 'Only shared games and pieces can go in the forum.' USING ERRCODE = 'P0001';
  END IF;
  IF public.current_user_is_staff() THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'forum_replies' AND EXISTS (
    SELECT 1 FROM public.forum_replies x WHERE x.topic_id = NEW.topic_id AND x.author_id = me
      AND COALESCE(x.shared_game_id::text, x.shared_piece_id::text, x.shared_builtin_id) = it) THEN
    RAISE EXCEPTION 'You already shared this in that topic.' USING ERRCODE = 'P0001';
  END IF;
  -- The same thing over and over, in different topics.
  FOR r IN SELECT * FROM public.use_limits WHERE what = 'share the same thing' ORDER BY seconds LOOP
    IF NOT public.take_rate_limit(concat_ws(':', 'use', 'share', r.seconds, it, me), r.most, r.seconds) THEN
      RAISE EXCEPTION 'You''ve shared this one a lot already. Try again another day.' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.check_shared() FROM PUBLIC, anon, authenticated;
-- After the forum's own checks, so a post that is refused anyway doesn't count.
DROP TRIGGER IF EXISTS zz_check_shared ON public.forum_topics;
CREATE TRIGGER zz_check_shared BEFORE INSERT OR UPDATE ON public.forum_topics
  FOR EACH ROW EXECUTE FUNCTION public.check_shared();
DROP TRIGGER IF EXISTS zz_check_shared ON public.forum_replies;
CREATE TRIGGER zz_check_shared BEFORE INSERT OR UPDATE ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.check_shared();

-- What a visitor reads, now with what was shared. The server turns the ids into cards.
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
    -- Only a piece that is public now. Its own page shows the rest.
    'shared_piece', (SELECT jsonb_build_object('slug', p.slug, 'name', p.name) FROM public.custom_pieces p
                     WHERE p.id = t.shared_piece_id AND p.visibility = 'public' AND NOT p.is_hidden),
    'replies', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'body', public.blank_emails(r.body), 'author_name', public.forum_author_name(r.author_id),
        'shared_game_id', r.shared_game_id, 'shared_piece_id', r.shared_piece_id, 'shared_builtin_id', r.shared_builtin_id,
        'created_at', r.created_at, 'edited', r.edited_at IS NOT NULL, 'like_count', r.like_count) ORDER BY r.created_at)
      FROM (SELECT * FROM public.forum_replies WHERE topic_id = t.id ORDER BY created_at LIMIT 1000) r
      WHERE NOT public.forum_post_reported('forum_reply', r.id)), '[]'::jsonb))
  FROM public.forum_topics t
  WHERE t.id = _id AND NOT public.forum_post_reported('forum_topic', t.id)
$$;
REVOKE ALL ON FUNCTION public.public_forum_topic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_forum_topic(uuid) TO anon, authenticated, service_role;

-- The list says which game a topic is about.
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
          (SELECT g.name FROM public.published_games g WHERE g.id = t.shared_game_id AND NOT g.is_hidden)))) AS row
    FROM public.forum_topics t
    WHERE NOT public.forum_post_reported('forum_topic', t.id)
      AND CASE WHEN _category IS NULL THEN t.category IS DISTINCT FROM 'updates' ELSE t.category = _category END
    ORDER BY t.is_pinned DESC, t.last_activity_at DESC, t.id
    LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0)
  ) x
$$;
REVOKE ALL ON FUNCTION public.public_forum_topics(text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_forum_topics(text, int, int) TO anon, authenticated, service_role;

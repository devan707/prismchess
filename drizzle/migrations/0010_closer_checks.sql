-- The database checks more itself, for who goes around the app and talks to it directly. Can run twice.

-- ── Nobody can ask about other people ────────────────────────────────────
-- Inside the rules these are always asked about whoever is signed in. The game's own server has no auth.uid().
CREATE OR REPLACE FUNCTION public.are_friends(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (auth.uid() IS NULL OR auth.uid() IN (_a, _b)) AND EXISTS (
    SELECT 1 FROM public.friendships WHERE status = 'accepted' AND user_a = LEAST(_a, _b) AND user_b = GREATEST(_a, _b))
$$;
CREATE OR REPLACE FUNCTION public.is_blocked_either(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (auth.uid() IS NULL OR auth.uid() IN (_a, _b)) AND EXISTS (
    SELECT 1 FROM public.blocks WHERE (blocker_id = _a AND blocked_id = _b) OR (blocker_id = _b AND blocked_id = _a))
$$;
CREATE OR REPLACE FUNCTION public.share_active_match(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (auth.uid() IS NULL OR auth.uid() IN (_a, _b)) AND EXISTS (
    SELECT 1 FROM public.matches m WHERE m.status IN ('open', 'active')
      AND ((m.host_id = _a AND m.guest_id = _b) OR (m.host_id = _b AND m.guest_id = _a)))
$$;
CREATE OR REPLACE FUNCTION public.is_match_participant(_match_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (auth.uid() IS NULL OR auth.uid() = _user_id) AND EXISTS (
    SELECT 1 FROM public.matches m WHERE m.id = _match_id AND (m.host_id = _user_id OR m.guest_id = _user_id))
$$;

-- Two functions need to know it about somebody else. They ask this one, which nobody can call from outside.
CREATE OR REPLACE FUNCTION public.works_here(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin', 'moderator'))
$$;
REVOKE ALL ON FUNCTION public.works_here(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.works_here(uuid) TO service_role;
DO $do$ DECLARE def text; BEGIN
  def := pg_get_functiondef('public.staff_wrote_to_me(uuid)'::regprocedure);
  IF def NOT LIKE '%works_here%' THEN
    EXECUTE replace(def, '(public.has_role(m.sender_id, ''admin'') OR public.has_role(m.sender_id, ''moderator''))', 'public.works_here(m.sender_id)');
  END IF;
  def := pg_get_functiondef('public.hide_after_reports()'::regprocedure);
  IF def NOT LIKE '%works_here%' THEN
    EXECUTE replace(def, 'public.has_role(maker, ''admin''::public.app_role) OR public.has_role(maker, ''moderator''::public.app_role)', 'public.works_here(maker)');
  END IF;
  IF pg_get_functiondef('public.staff_wrote_to_me(uuid)'::regprocedure) NOT LIKE '%works_here%'
     OR pg_get_functiondef('public.hide_after_reports()'::regprocedure) NOT LIKE '%works_here%' THEN
    RAISE EXCEPTION 'A function isn''t what this expects.';
  END IF;
END $do$;
-- A suspended account has no staff rights, whatever its role. Every staff rule goes through here.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (auth.uid() IS NULL OR auth.uid() = _user_id)
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND suspended_until > now())
$$;

-- ── The terms and setting up an account ──────────────────────────────────
-- The oldest versions that can still be agreed to. The same as in src/lib/legal.ts. A test keeps them alike.
CREATE OR REPLACE FUNCTION public.terms_now(OUT tos text, OUT privacy text)
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT '2026-12-30'::text, '2026-12-28'::text $$;
CREATE OR REPLACE FUNCTION public.keep_terms_honest()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
DECLARE
  was public.profiles;
  t record;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN was := OLD; ELSE was.onboarded := false; END IF;
  IF (NEW.tos_version, NEW.privacy_version, NEW.tos_accepted_at) IS DISTINCT FROM (was.tos_version, was.privacy_version, was.tos_accepted_at) THEN
    SELECT * INTO t FROM public.terms_now();
    IF NEW.tos_accepted_at IS NOT NULL AND NEW.tos_version ~ '^\d{4}-\d\d-\d\d$' AND NEW.privacy_version ~ '^\d{4}-\d\d-\d\d$'
       AND NEW.tos_version >= t.tos AND NEW.privacy_version >= t.privacy THEN
      NEW.tos_accepted_at := now();
    ELSE
      NEW.tos_version := was.tos_version; NEW.privacy_version := was.privacy_version; NEW.tos_accepted_at := was.tos_accepted_at;
    END IF;
  END IF;
  -- Set up means: a name, old enough, and the terms. It doesn't go back.
  NEW.onboarded := was.onboarded OR (NEW.onboarded AND NEW.age_confirmed AND NEW.tos_accepted_at IS NOT NULL
    AND NOT (NEW.username ~ '^player_[0-9a-f]{10}$' AND NEW.display_name IS NOT DISTINCT FROM 'New player'));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS keep_terms_honest ON public.profiles;
CREATE TRIGGER keep_terms_honest BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.keep_terms_honest();

-- ── Times are the database's ─────────────────────────────────────────────
-- "zy": after check_forum_post, which sets it when the words change.
CREATE OR REPLACE FUNCTION public.keep_edit_time()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.edited_at := CASE WHEN NEW.body IS DISTINCT FROM OLD.body THEN now() ELSE OLD.edited_at END;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS zy_keep_edit_time ON public.forum_topics;
CREATE TRIGGER zy_keep_edit_time BEFORE UPDATE ON public.forum_topics FOR EACH ROW EXECUTE FUNCTION public.keep_edit_time();
DROP TRIGGER IF EXISTS zy_keep_edit_time ON public.forum_replies;
CREATE TRIGGER zy_keep_edit_time BEFORE UPDATE ON public.forum_replies FOR EACH ROW EXECUTE FUNCTION public.keep_edit_time();

CREATE OR REPLACE FUNCTION public.said_now()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN NEW.created_at := now(); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS said_now ON public.match_chat_messages;
CREATE TRIGGER said_now BEFORE INSERT ON public.match_chat_messages FOR EACH ROW EXECUTE FUNCTION public.said_now();
DROP TRIGGER IF EXISTS said_now ON public.dm_messages;
CREATE TRIGGER said_now BEFORE INSERT ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION public.said_now();

-- Read once, now, and never unread again.
CREATE OR REPLACE FUNCTION public.read_now()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.read_at := COALESCE(OLD.read_at, CASE WHEN NEW.read_at IS NOT NULL THEN now() END);
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS read_now ON public.dm_messages;
CREATE TRIGGER read_now BEFORE UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION public.read_now();

-- ── Comments show where their game or piece does ─────────────────────────
-- What's behind them is looked up with the reader's own rights. A maker still sees what was said under their own.
DROP POLICY IF EXISTS "Game comments public read" ON public.game_comments;
DROP POLICY IF EXISTS "Comments show with their post" ON public.game_comments;
CREATE POLICY "Comments show with their post" ON public.game_comments FOR SELECT TO anon, authenticated USING (
  builtin_id IS NOT NULL
  OR author_id = (SELECT auth.uid())
  OR EXISTS (SELECT 1 FROM public.published_games g WHERE g.id = game_id AND ((NOT g.is_hidden AND NOT g.comments_off) OR g.author_id = (SELECT auth.uid())))
  OR EXISTS (SELECT 1 FROM public.custom_pieces p WHERE p.id = piece_id AND ((p.visibility = 'public' AND NOT p.is_hidden AND NOT p.comments_off) OR p.author_id = (SELECT auth.uid()))));
DROP POLICY IF EXISTS "Staff see every comment" ON public.game_comments;
CREATE POLICY "Staff see every comment" ON public.game_comments FOR SELECT TO authenticated USING ((SELECT public.current_user_is_staff()));

-- ── Plays and ratings ────────────────────────────────────────────────────
-- One play at a time, and ten a day for each game.
CREATE OR REPLACE FUNCTION public.one_play()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.plays := 1; NEW.created_at := now(); RETURN NEW; END IF;
  NEW.id := OLD.id; NEW.user_id := OLD.user_id; NEW.variant_key := OLD.variant_key; NEW.created_at := OLD.created_at;
  NEW.plays := OLD.plays + CASE WHEN public.take_rate_limit('play:' || md5(OLD.variant_key) || ':' || OLD.user_id, 10, 86400) THEN 1 ELSE 0 END;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS one_play ON public.variant_plays;
CREATE TRIGGER one_play BEFORE INSERT OR UPDATE ON public.variant_plays FOR EACH ROW EXECUTE FUNCTION public.one_play();

-- Only who played it rates it, by what src/lib/post.functions.ts looks at. A quest is taken on trust there and here.
CREATE OR REPLACE FUNCTION public.played_first()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  it text := COALESCE(NEW.game_id::text, NEW.builtin_id);
BEGIN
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
DROP TRIGGER IF EXISTS played_first ON public.game_ratings;
CREATE TRIGGER played_first BEFORE INSERT ON public.game_ratings FOR EACH ROW EXECUTE FUNCTION public.played_first();

-- A play by somebody without an account counts on the card, and brings its maker no points: anyone can make those up.
DO $do$ DECLARE
  def text := pg_get_functiondef('public.count_play_for_makers(text, uuid, uuid, text, text[])'::regprocedure);
  line text := '  PERFORM public.count_play(_who, _player, _game_id, _builtin_id, _piece_def_ids);';
BEGIN
  IF def LIKE '%u.is_anonymous%' THEN RETURN; END IF;
  IF position(line IN def) = 0 THEN RAISE EXCEPTION 'count_play_for_makers isn''t what this expects.'; END IF;
  EXECUTE replace(def, line, line || E'\n  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _player AND u.is_anonymous IS NOT TRUE) THEN RETURN; END IF;');
END $do$;

-- ── Games against the computer ───────────────────────────────────────────
-- The player's own device writes them down. They count for badges once the server has played every move again
-- (src/lib/solo-check.server.ts). Those from before stay as they are.
DO $do$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'solo_games' AND column_name = 'checked') THEN
    -- Null until it was looked at.
    ALTER TABLE public.solo_games ADD COLUMN checked boolean;
    UPDATE public.solo_games SET checked = true WHERE checked IS NULL;
  END IF;
END $do$;
CREATE INDEX IF NOT EXISTS solo_games_unchecked ON public.solo_games (user_id, created_at) WHERE checked IS NULL;
CREATE OR REPLACE FUNCTION public.not_checked_yet()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN NEW.checked := NULL; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS not_checked_yet ON public.solo_games;
CREATE TRIGGER not_checked_yet BEFORE INSERT OR UPDATE ON public.solo_games FOR EACH ROW EXECUTE FUNCTION public.not_checked_yet();
DO $do$ DECLARE
  def text := pg_get_functiondef('public.finished_games(uuid)'::regprocedure);
  line text := 'FROM public.solo_games s WHERE s.user_id = _user';
BEGIN
  IF def LIKE '%s.checked%' THEN RETURN; END IF;
  IF position(line IN def) = 0 THEN RAISE EXCEPTION 'finished_games isn''t what this expects.'; END IF;
  EXECUTE replace(def, line, line || ' AND s.checked');
END $do$;

-- ── Shards for sharing what the Wizard made ──────────────────────────────
-- A page can say that he made something. The shards for it also need an ask that he really got, which only the server writes.
DO $do$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'chests' AND column_name = 'asked') THEN
    ALTER TABLE public.chests ADD COLUMN asked boolean NOT NULL DEFAULT false;
    -- Older asks weren't told apart from drawings, so who used shards before counts as having asked.
    UPDATE public.chests SET asked = true WHERE used > 0;
  END IF;
END $do$;
CREATE OR REPLACE FUNCTION public.asked_him()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NEW.is_ask AND NEW.user_id IS NOT NULL THEN UPDATE public.chests SET asked = true WHERE user_id = NEW.user_id AND NOT asked; END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS asked_him ON public.paid_drawings;
CREATE TRIGGER asked_him AFTER INSERT OR UPDATE OF is_ask, user_id ON public.paid_drawings FOR EACH ROW EXECUTE FUNCTION public.asked_him();
DO $do$ DECLARE
  def text := pg_get_functiondef('public.open_chest(uuid)'::regprocedure);
  line text := '''wizard-share'', 100 WHERE c.used > 0 AND (';
BEGIN
  IF def LIKE '%c.asked AND (%' THEN RETURN; END IF;
  IF position(line IN def) = 0 THEN RAISE EXCEPTION 'open_chest isn''t what this expects.'; END IF;
  EXECUTE replace(def, line, '''wizard-share'', 100 WHERE c.asked AND (');
END $do$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['terms_now()', 'keep_terms_honest()', 'keep_edit_time()', 'said_now()', 'read_now()', 'one_play()', 'played_first()', 'not_checked_yet()', 'asked_him()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;
-- keep_terms_honest runs with the player's rights, so they may read the two dates.
GRANT EXECUTE ON FUNCTION public.terms_now() TO authenticated;

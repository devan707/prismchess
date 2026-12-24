-- Guests, private invites, and picture approval.
--
-- Go-live notes
--   * Ship this together with the code on the same branch. The old invite page
--     reads open invites directly, which step 2 closes.
--   * Guests also need "anonymous sign-ins" switched on in the auth settings.
--     Until then the invite page falls back to asking people to sign up.

-- ─── 1. Guests ───────────────────────────────────────────────────────────────

-- True when the caller is signed in as a guest (no email, no account).
CREATE OR REPLACE FUNCTION public.is_guest()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO ''
AS $$
  SELECT COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;
GRANT EXECUTE ON FUNCTION public.is_guest() TO anon, authenticated, service_role;

-- Guests get a neutral, made-up name. They can't type one, so there is nothing
-- to moderate. No welcome message either.
CREATE OR REPLACE FUNCTION public.handle_new_guest()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  names text[] := ARRAY['Knight','Bishop','Rook','Pawn','Queen','King','Archer','Dragon','Wizard','Oracle'];
  candidate text;
BEGIN
  LOOP
    candidate := 'guest_' || pg_catalog.left(pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''), 10);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE username = candidate);
  END LOOP;
  INSERT INTO public.profiles (id, username, display_name)
  VALUES (
    NEW.id,
    candidate,
    'Guest ' || names[1 + pg_catalog.floor(pg_catalog.random() * pg_catalog.array_length(names, 1))::int]
  );
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_guest() FROM PUBLIC, anon, authenticated;

-- handle_new_user() itself is left alone, so other changes to it still apply.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW WHEN (NEW.is_anonymous IS NOT TRUE)
  EXECUTE FUNCTION public.handle_new_user();
DROP TRIGGER IF EXISTS on_auth_guest_created ON auth.users;
CREATE TRIGGER on_auth_guest_created
  AFTER INSERT ON auth.users
  FOR EACH ROW WHEN (NEW.is_anonymous IS TRUE)
  EXECUTE FUNCTION public.handle_new_guest();

-- Guests can play. They can't write anything other people read: no chat,
-- comments, forum posts, messages, friend requests, pieces, games or pictures.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles','custom_pieces','piece_likes','piece_ability_requests',
    'published_games','game_likes','game_comments',
    'forum_topics','forum_replies','forum_likes','topic_suggestions',
    'friendships','blocks','dm_threads','dm_messages','match_chat_messages','reports'
  ] LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('DROP POLICY IF EXISTS "Guests cannot insert" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Guests cannot update" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Guests cannot insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_guest())', t);
    EXECUTE format('CREATE POLICY "Guests cannot update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT public.is_guest())', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Guests cannot upload" ON storage.objects;
CREATE POLICY "Guests cannot upload" ON storage.objects
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT public.is_guest());

-- Guests can invite a friend by link, never post to the public lobby.
DROP POLICY IF EXISTS "Guests can only invite by link" ON public.matches;
CREATE POLICY "Guests can only invite by link" ON public.matches
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT public.is_guest() OR visibility = 'link');

-- A new game always starts open with an empty seat. Otherwise a player could
-- write themselves into a "current game" with a stranger, which also unlocks
-- private messages to them.
DROP POLICY IF EXISTS "New matches start open" ON public.matches;
CREATE POLICY "New matches start open" ON public.matches
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (status = 'open' AND guest_id IS NULL AND result IS NULL);

-- A cap on open invites, so nobody can fill the table.
CREATE OR REPLACE FUNCTION public.limit_open_matches()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  open_now int;
  cap int;
BEGIN
  IF NEW.status <> 'open' THEN RETURN NEW; END IF;
  SELECT CASE WHEN u.is_anonymous IS TRUE THEN 3 ELSE 20 END INTO cap
  FROM auth.users u WHERE u.id = NEW.host_id;
  SELECT count(*) INTO open_now
  FROM public.matches m
  WHERE m.host_id = NEW.host_id
    AND m.status = 'open'
    AND (m.expires_at IS NULL OR m.expires_at > now());
  IF open_now >= COALESCE(cap, 3) THEN
    RAISE EXCEPTION 'You have too many open invites. Cancel one first.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.limit_open_matches() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS matches_limit_open ON public.matches;
CREATE TRIGGER matches_limit_open
  BEFORE INSERT ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.limit_open_matches();

-- Tidy up guests nobody is using: never played after 7 days, or idle for 90.
-- A guest who shares a game with a real account stays, so that player keeps the game.
CREATE OR REPLACE FUNCTION public.cleanup_idle_guests()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  removed int;
BEGIN
  DELETE FROM public.art_uploads WHERE status = 'replaced' AND created_at < now() - interval '30 days';
  WITH gone AS (
    DELETE FROM auth.users u
    WHERE u.is_anonymous IS TRUE
      AND u.created_at < now() - interval '7 days'
      AND NOT EXISTS (
        SELECT 1
        FROM public.matches m
        LEFT JOIN auth.users o
          ON o.id = CASE WHEN m.host_id = u.id THEN m.guest_id ELSE m.host_id END
        WHERE (m.host_id = u.id OR m.guest_id = u.id)
          AND (
            m.updated_at > now() - interval '90 days'
            OR (o.id IS NOT NULL AND o.is_anonymous IS NOT TRUE)
          )
      )
    RETURNING 1
  )
  SELECT count(*) INTO removed FROM gone;
  RETURN removed;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.cleanup_idle_guests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_idle_guests() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('cleanup-idle-guests', '17 9 * * *', 'SELECT public.cleanup_idle_guests()');
  END IF;
END $$;

-- ─── 2. Private invites stay private ─────────────────────────────────────────
-- Until now anyone could list every open invite, link included, and take a game
-- meant for a friend. The server now looks an invite up by its exact link.
DROP POLICY IF EXISTS "anon_can_preview_open_challenge" ON public.matches;
DROP POLICY IF EXISTS "View open link challenges" ON public.matches;
REVOKE ALL ON public.matches FROM anon;

-- Links without "/" or "+", which break in some chat apps.
ALTER TABLE public.matches
  ALTER COLUMN share_token SET DEFAULT translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/', '-_');

-- ─── 3. Pictures wait for approval ───────────────────────────────────────────

CREATE TABLE public.art_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- 'board' is reserved for custom boards later.
  kind text NOT NULL CHECK (kind IN ('piece','cover','avatar','board')),
  -- piece: custom_pieces.id, cover: published_games.id, avatar: profiles.id
  target_id uuid NOT NULL,
  path text NOT NULL UNIQUE,
  -- 'replaced': the file is deleted, the line stays a while so daily limits count.
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','replaced')),
  bytes integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz
);
CREATE INDEX art_uploads_queue_idx ON public.art_uploads (status, created_at DESC);
CREATE INDEX art_uploads_owner_idx ON public.art_uploads (owner_id, created_at DESC);
CREATE INDEX art_uploads_target_idx ON public.art_uploads (kind, target_id);

-- Only the server writes here. Owners can see where their own pictures stand.
GRANT SELECT ON public.art_uploads TO authenticated;
GRANT ALL ON public.art_uploads TO service_role;
ALTER TABLE public.art_uploads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners see their own pictures" ON public.art_uploads
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins and mods see all pictures" ON public.art_uploads
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));

ALTER TABLE public.published_games ADD COLUMN IF NOT EXISTS cover_url text;

-- Piece pictures that are already live stay live. They can be hidden from the
-- new screen like any other.
INSERT INTO public.art_uploads (owner_id, kind, target_id, path, status, created_at)
SELECT author_id, 'piece', id, image_path, 'approved', updated_at
FROM public.custom_pieces
WHERE image_path IS NOT NULL
ON CONFLICT (path) DO NOTHING;

-- Uploads go through the server, which checks the file. Without this, a player
-- could swap an approved picture for another one behind the approval.
DROP POLICY IF EXISTS "piece_images_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "piece_images_update_own" ON storage.objects;
DROP POLICY IF EXISTS "piece_images_select_public" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users can replace their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Avatars are readable by signed-in users" ON storage.objects;

-- Players can edit their own pieces and games, but not the columns that decide
-- what other people see. Triggers and the server run as other roles and pass.
CREATE OR REPLACE FUNCTION public.guard_piece_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF current_user <> 'authenticated'
     OR public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'moderator'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_hidden := false; NEW.is_featured := false;
    NEW.like_count := 0; NEW.play_count := 0;
    NEW.image_path := NULL; NEW.image_url := NULL;
  ELSE
    NEW.is_hidden := OLD.is_hidden; NEW.is_featured := OLD.is_featured;
    NEW.like_count := OLD.like_count; NEW.play_count := OLD.play_count;
    NEW.image_path := OLD.image_path; NEW.image_url := OLD.image_url;
    NEW.author_id := OLD.author_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS custom_pieces_guard ON public.custom_pieces;
CREATE TRIGGER custom_pieces_guard BEFORE INSERT OR UPDATE ON public.custom_pieces
  FOR EACH ROW EXECUTE FUNCTION public.guard_piece_columns();

CREATE OR REPLACE FUNCTION public.guard_game_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF current_user <> 'authenticated'
     OR public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'moderator'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_hidden := false; NEW.is_featured := false;
    NEW.like_count := 0; NEW.comment_count := 0;
    NEW.cover_url := NULL;
  ELSE
    NEW.is_hidden := OLD.is_hidden; NEW.is_featured := OLD.is_featured;
    NEW.like_count := OLD.like_count; NEW.comment_count := OLD.comment_count;
    NEW.cover_url := OLD.cover_url;
    NEW.author_id := OLD.author_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS published_games_guard ON public.published_games;
CREATE TRIGGER published_games_guard BEFORE INSERT OR UPDATE ON public.published_games
  FOR EACH ROW EXECUTE FUNCTION public.guard_game_columns();

-- A profile picture can only be one of the player's own uploads, never any
-- address on the internet.
CREATE OR REPLACE FUNCTION public.guard_avatar_url()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF NEW.avatar_url IS NOT NULL
     AND NEW.avatar_url !~ ('^(https?://[^/]+)?/api/public/piece-img/' || NEW.id::text || '/avatar-[A-Za-z0-9._-]+(\?.*)?$') THEN
    IF TG_OP = 'UPDATE' AND NEW.avatar_url IS NOT DISTINCT FROM OLD.avatar_url THEN
      RETURN NEW;
    END IF;
    NEW.avatar_url := NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS profiles_guard_avatar ON public.profiles;
CREATE TRIGGER profiles_guard_avatar BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_avatar_url();

-- Reports can be about a picture.
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_target_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_target_type_check
  CHECK (target_type IN ('user','dm_message','match_message','comment','game','forum_reply','piece','cover','avatar'));

-- Designs and pieces carry picture addresses into other people's browsers. Only
-- addresses that go through the approval above are allowed, whoever writes them.
CREATE OR REPLACE FUNCTION public.only_our_pictures()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF (to_jsonb(NEW) ->> TG_ARGV[0]) ~ '"(imageUrl|white|black)"\s*:\s*"(?!/api/public/piece-img/[0-9a-f-]{36}/)' THEN
    RAISE EXCEPTION 'Pictures have to be uploaded here first.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER custom_pieces_pictures BEFORE INSERT OR UPDATE OF def ON public.custom_pieces
  FOR EACH ROW EXECUTE FUNCTION public.only_our_pictures('def');
CREATE TRIGGER published_games_pictures BEFORE INSERT OR UPDATE OF design ON public.published_games
  FOR EACH ROW EXECUTE FUNCTION public.only_our_pictures('design');
CREATE TRIGGER matches_pictures BEFORE INSERT ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.only_our_pictures('design');

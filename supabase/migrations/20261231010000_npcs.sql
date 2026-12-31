-- The game's own characters: Blacksmith, Purple Jester and Gatekeeper. They're automated, everybody can
-- see that, and nobody can sign in to them. Their names are the same as in src/lib/npcs.ts. A test keeps
-- them alike. All three start switched off, and the staff check what they say.

-- ── Who they are ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.npcs (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  key text NOT NULL UNIQUE,
  on_duty boolean NOT NULL DEFAULT false
);
ALTER TABLE public.npcs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.npcs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.npcs TO service_role;

DO $$
DECLARE n record;
BEGIN
  FOR n IN SELECT * FROM (VALUES
    ('c0e4ab55-5fd1-485f-9791-ca56d4c2b175'::uuid, 'blacksmith', 'blacksmith', 'Blacksmith', 'piece:b:medieval-and-war/blacksmith-anvil'),
    ('61ed0d58-2e88-4cb7-a80e-73af4ce32f6f'::uuid, 'jester', 'purple_jester', 'Purple Jester', 'piece:b:medieval-and-war/jester'),
    ('24d0a648-92cf-473f-96c8-36ee5b5b3d95'::uuid, 'gatekeeper', 'gatekeeper', 'Gatekeeper', 'piece:b:medieval-and-war/gatehouse')
  ) AS v (id, key, username, name, avatar) LOOP
    -- No address, no password and no identity, so there's no way in.
    INSERT INTO auth.users (instance_id, id, aud, role, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change)
      VALUES ('00000000-0000-0000-0000-000000000000', n.id, 'authenticated', 'authenticated', '{"npc": true}', '{}', now(), now(), '', '', '', '')
      ON CONFLICT (id) DO NOTHING;
    -- The new account got a profile and a welcome message like everybody's. They only need the profile.
    DELETE FROM public.dm_threads WHERE n.id IN (user_a, user_b);
    INSERT INTO public.profiles (id, username, display_name) VALUES (n.id, n.username, n.name) ON CONFLICT (id) DO NOTHING;
    UPDATE public.profiles SET username = n.username, display_name = n.name, avatar = n.avatar, onboarded = true, show_stats = false,
        gameplay_notify_opt_in = false, answer_email_opt_in = false WHERE id = n.id;
    INSERT INTO public.npcs (id, key) VALUES (n.id, n.key) ON CONFLICT (id) DO NOTHING;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.is_npc(_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.npcs WHERE id = _id)
$$;
REVOKE ALL ON FUNCTION public.is_npc(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_npc(uuid) TO anon, authenticated, service_role;

-- ── What they say ────────────────────────────────────────────────────────
-- One line for everything they looked at, so they never look twice. Players can't read it.
CREATE TABLE IF NOT EXISTS public.npc_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  npc_id uuid NOT NULL REFERENCES public.npcs(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('topic', 'reply', 'game', 'comment', 'request', 'support')),
  -- What it answers.
  target_id uuid NOT NULL,
  player_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  -- What it wrote, and what goes out after the staff looked at it.
  draft text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  liked boolean NOT NULL DEFAULT false,
  -- For the staff: why it said that, or why it left it alone.
  why text NOT NULL DEFAULT '',
  -- waiting: the staff look first. ready: goes out after post_after. left: nothing to say, or it's for a person.
  status text NOT NULL CHECK (status IN ('waiting', 'ready', 'posted', 'dropped', 'left')),
  post_after timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  posted_at timestamptz,
  -- The player wanted a person after all.
  asked_person_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, target_id)
);
CREATE INDEX IF NOT EXISTS npc_replies_status_idx ON public.npc_replies (status, created_at DESC);
CREATE INDEX IF NOT EXISTS npc_replies_player_idx ON public.npc_replies (player_id);
ALTER TABLE public.npc_replies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.npc_replies FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.npc_replies TO service_role;

-- "Liked this game", on an NPC's own comment. It never counts as a like, so what's popular stays up to players.
ALTER TABLE public.game_comments ADD COLUMN IF NOT EXISTS liked_it boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.only_npcs_liked_it()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.liked_it := CASE WHEN TG_OP = 'UPDATE' THEN OLD.liked_it ELSE false END;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.only_npcs_liked_it() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS only_npcs_liked_it ON public.game_comments;
CREATE TRIGGER only_npcs_liked_it BEFORE INSERT OR UPDATE ON public.game_comments
  FOR EACH ROW EXECUTE FUNCTION public.only_npcs_liked_it();

-- Nobody can be friends with one, or write to it in private.
CREATE OR REPLACE FUNCTION public.not_with_npcs()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF public.is_npc(NEW.user_a) OR public.is_npc(NEW.user_b) THEN
    RAISE EXCEPTION 'NPCs don''t have friends or private messages. You can answer them in the forum.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.not_with_npcs() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS not_with_npcs ON public.friendships;
CREATE TRIGGER not_with_npcs BEFORE INSERT ON public.friendships FOR EACH ROW EXECUTE FUNCTION public.not_with_npcs();
DROP TRIGGER IF EXISTS not_with_npcs ON public.dm_threads;
CREATE TRIGGER not_with_npcs BEFORE INSERT ON public.dm_threads FOR EACH ROW EXECUTE FUNCTION public.not_with_npcs();

-- ── What others see of it ────────────────────────────────────────────────
-- As before, and a visitor sees who's an NPC too.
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
        'id', r.id, 'body', public.blank_emails(r.body), 'author_name', public.forum_author_name(r.author_id), 'npc', public.is_npc(r.author_id),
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

-- As before, but five replies on a topic are five from players.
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
        SELECT count(*) AS n FROM public.forum_topics t JOIN public.forum_replies r ON r.topic_id = t.id AND r.author_id <> _user AND NOT public.is_npc(r.author_id)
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

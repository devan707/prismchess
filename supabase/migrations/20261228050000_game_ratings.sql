-- Rating a game after playing it, from one to five prisms, and a private word to its maker when
-- something went wrong. For shared games and our own, quests too. `ratings` is something else:
-- how strong a player is.
-- Only adds. The version before this one works with it, and ignores it. It has to run before the code.
-- Uses rules that live only in the database, not in this folder: current_user_suspended,
-- keep_to_limits and no_slurs (the going-live notes say where).

CREATE TABLE IF NOT EXISTS public.game_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id uuid REFERENCES public.published_games(id) ON DELETE CASCADE,
  builtin_id text REFERENCES public.builtin_games(id) ON DELETE CASCADE,
  prisms smallint NOT NULL CHECK (prisms BETWEEN 1 AND 5),
  -- What went wrong, for a low one. Only the maker and staff read these, without a name.
  why text CHECK (why IN ('broken', 'unclear', 'hard', 'taste')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT game_ratings_about_one_game CHECK (num_nonnulls(game_id, builtin_id) = 1),
  UNIQUE (user_id, game_id),
  UNIQUE (user_id, builtin_id)
);
CREATE INDEX IF NOT EXISTS game_ratings_game_idx ON public.game_ratings (game_id) WHERE game_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS game_ratings_builtin_idx ON public.game_ratings (builtin_id) WHERE builtin_id IS NOT NULL;

-- ── What a rating may be ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.check_game_rating()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  me uuid := auth.uid();
  maker uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.id := OLD.id; NEW.user_id := OLD.user_id; NEW.game_id := OLD.game_id; NEW.builtin_id := OLD.builtin_id;
    NEW.created_at := OLD.created_at;
  ELSE
    NEW.created_at := now();
  END IF;
  NEW.updated_at := now();
  -- Someone who likes it after all takes back what went wrong.
  IF NEW.prisms > 2 THEN NEW.why := NULL; NEW.note := ''; END IF;
  IF me IS NULL OR NEW.game_id IS NULL THEN RETURN NEW; END IF;
  SELECT author_id INTO maker FROM public.published_games WHERE id = NEW.game_id AND NOT is_hidden;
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
REVOKE ALL ON FUNCTION public.check_game_rating() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS check_game_rating ON public.game_ratings;
CREATE TRIGGER check_game_rating BEFORE INSERT OR UPDATE ON public.game_ratings
  FOR EACH ROW EXECUTE FUNCTION public.check_game_rating();

-- ── The numbers on the game itself ───────────────────────────────────────
ALTER TABLE public.published_games
  ADD COLUMN IF NOT EXISTS rating_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_sum integer NOT NULL DEFAULT 0;
ALTER TABLE public.builtin_games
  ADD COLUMN IF NOT EXISTS rating_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_sum integer NOT NULL DEFAULT 0;

-- Like the other counters, these are ours: a player's own update keeps the old value.
CREATE OR REPLACE FUNCTION public.keep_rating_counts()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.rating_count := 0; NEW.rating_sum := 0;
  ELSE NEW.rating_count := OLD.rating_count; NEW.rating_sum := OLD.rating_sum; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS keep_rating_counts ON public.published_games;
CREATE TRIGGER keep_rating_counts BEFORE INSERT OR UPDATE ON public.published_games
  FOR EACH ROW EXECUTE FUNCTION public.keep_rating_counts();

CREATE OR REPLACE FUNCTION public.bump_game_rating()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  _game uuid := COALESCE(NEW.game_id, OLD.game_id);
  _ours text := COALESCE(NEW.builtin_id, OLD.builtin_id);
BEGIN
  IF _game IS NOT NULL THEN
    UPDATE public.published_games g SET rating_count = n.c, rating_sum = n.s
      FROM (SELECT count(*)::integer AS c, COALESCE(sum(prisms), 0)::integer AS s FROM public.game_ratings WHERE game_id = _game) n WHERE g.id = _game;
  ELSE
    UPDATE public.builtin_games g SET rating_count = n.c, rating_sum = n.s
      FROM (SELECT count(*)::integer AS c, COALESCE(sum(prisms), 0)::integer AS s FROM public.game_ratings WHERE builtin_id = _ours) n WHERE g.id = _ours;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.bump_game_rating() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS game_ratings_bump ON public.game_ratings;
CREATE TRIGGER game_ratings_bump AFTER INSERT OR UPDATE OF prisms OR DELETE ON public.game_ratings
  FOR EACH ROW EXECUTE FUNCTION public.bump_game_rating();

-- ── Who may ──────────────────────────────────────────────────────────────
-- A rating is only for the player who gave it. Everyone else sees the numbers, and the game's
-- own server hands the maker what went wrong, without a name.
ALTER TABLE public.game_ratings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_ratings FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.game_ratings TO authenticated;
GRANT UPDATE (prisms, why, note) ON public.game_ratings TO authenticated;
GRANT ALL ON public.game_ratings TO service_role;
DROP POLICY IF EXISTS "Own ratings" ON public.game_ratings;
CREATE POLICY "Own ratings" ON public.game_ratings FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Guests cannot rate" ON public.game_ratings;
CREATE POLICY "Guests cannot rate" ON public.game_ratings AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_guest());
DROP POLICY IF EXISTS "Terms come first" ON public.game_ratings;
CREATE POLICY "Terms come first" ON public.game_ratings AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.has_accepted_terms());
DROP POLICY IF EXISTS "Not while suspended" ON public.game_ratings;
CREATE POLICY "Not while suspended" ON public.game_ratings AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.current_user_suspended());
DROP POLICY IF EXISTS "No changes while suspended" ON public.game_ratings;
CREATE POLICY "No changes while suspended" ON public.game_ratings AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT public.current_user_suspended());
DROP TRIGGER IF EXISTS keep_to_limits ON public.game_ratings;
CREATE TRIGGER keep_to_limits BEFORE INSERT OR UPDATE ON public.game_ratings
  FOR EACH ROW EXECUTE FUNCTION public.keep_to_limits('user_id');
DROP TRIGGER IF EXISTS no_slurs ON public.game_ratings;
CREATE TRIGGER no_slurs BEFORE INSERT OR UPDATE OF note ON public.game_ratings
  FOR EACH ROW EXECUTE FUNCTION public.no_slurs('note');

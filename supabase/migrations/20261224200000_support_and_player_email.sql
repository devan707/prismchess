-- Support form, email list for players without an account, and play notices.

-- ── Limits ───────────────────────────────────────────────────────────────
-- A small fixed-window counter used by the forms that work without signing in.
CREATE TABLE public.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 1
);
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rate_limits FROM anon, authenticated;
GRANT ALL ON public.rate_limits TO service_role;

-- Counts one hit and says whether it is still within the limit.
CREATE OR REPLACE FUNCTION public.take_rate_limit(_key text, _max integer, _seconds integer)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.rate_limits AS r (key) VALUES (_key)
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE WHEN r.window_start < now() - make_interval(secs => _seconds) THEN 1 ELSE r.hits + 1 END,
    window_start = CASE WHEN r.window_start < now() - make_interval(secs => _seconds) THEN now() ELSE r.window_start END
  RETURNING hits <= _max;
$$;
REVOKE ALL ON FUNCTION public.take_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_rate_limit(text, integer, integer) TO service_role;

-- ── Support messages ─────────────────────────────────────────────────────
CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  topic text NOT NULL CHECK (topic IN ('bug', 'idea', 'account', 'other')),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 3000),
  reply_email text CHECK (length(reply_email) <= 254),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_messages_status_idx ON public.support_messages (status, created_at DESC);
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_messages FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.support_messages TO authenticated;
GRANT ALL ON public.support_messages TO service_role;
CREATE POLICY "Admins read support messages" ON public.support_messages
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins update support messages" ON public.support_messages
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- ── Email choices ────────────────────────────────────────────────────────
-- Players with an account keep their choices on their profile.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS play_email_opt_in boolean NOT NULL DEFAULT false;

-- Players without one are kept here, and only count once they confirm.
CREATE TABLE public.email_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email) AND length(email) <= 254),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.email_subscribers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_subscribers FROM anon, authenticated;
GRANT ALL ON public.email_subscribers TO service_role;

-- ── Play notices ─────────────────────────────────────────────────────────
-- How often other people played a public piece or game, and how much of that
-- its maker has been told about.
CREATE TABLE public.creation_plays (
  kind text NOT NULL CHECK (kind IN ('piece', 'game')),
  item_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plays integer NOT NULL DEFAULT 0,
  notified_plays integer NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, item_id)
);
CREATE INDEX creation_plays_owner_idx ON public.creation_plays (owner_id);
ALTER TABLE public.creation_plays ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.creation_plays FROM anon, authenticated;
GRANT ALL ON public.creation_plays TO service_role;

CREATE TABLE public.play_notice_log (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  last_sent_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.play_notice_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.play_notice_log FROM anon, authenticated;
GRANT ALL ON public.play_notice_log TO service_role;

-- Counts one play for every public piece and game named, except the player's own.
CREATE OR REPLACE FUNCTION public.record_creation_plays(_piece_def_ids text[], _game_id uuid, _player uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.creation_plays AS c (kind, item_id, owner_id, plays)
  SELECT 'piece', p.id, p.author_id, 1
    FROM public.custom_pieces p
   WHERE p.def->>'id' = ANY(_piece_def_ids)
     AND p.visibility = 'public' AND NOT p.is_hidden
     AND p.author_id IS DISTINCT FROM _player
  UNION ALL
  SELECT 'game', g.id, g.author_id, 1
    FROM public.published_games g
   WHERE g.id = _game_id AND NOT g.is_hidden
     AND g.author_id IS DISTINCT FROM _player
  ON CONFLICT (kind, item_id) DO UPDATE SET plays = c.plays + 1;
$$;
REVOKE ALL ON FUNCTION public.record_creation_plays(text[], uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_creation_plays(text[], uuid, uuid) TO service_role;

-- Hands out the makers who are due a notice, at most one a day each, and marks
-- them as told in the same step so two runs can't both send.
CREATE OR REPLACE FUNCTION public.claim_play_notices(_limit integer DEFAULT 50)
RETURNS TABLE (owner_id uuid, kind text, name text, slug text, new_plays integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  owners uuid[];
BEGIN
  WITH due AS (
    SELECT DISTINCT c.owner_id AS id
      FROM public.creation_plays c
      JOIN public.profiles p ON p.id = c.owner_id
     WHERE c.plays > c.notified_plays
       AND p.play_email_opt_in AND p.age_confirmed
     LIMIT _limit
  ), claimed AS (
    INSERT INTO public.play_notice_log AS l (owner_id, last_sent_at)
    SELECT id, now() FROM due
    ON CONFLICT ON CONSTRAINT play_notice_log_pkey DO UPDATE SET last_sent_at = now()
      WHERE l.last_sent_at < now() - interval '23 hours'
    RETURNING l.owner_id AS id
  )
  SELECT array_agg(id) INTO owners FROM claimed;

  RETURN QUERY
  WITH before AS (
    SELECT c.kind AS k, c.item_id AS i, c.owner_id AS o, c.plays - c.notified_plays AS n
      FROM public.creation_plays c
     WHERE c.owner_id = ANY(owners) AND c.plays > c.notified_plays
     FOR UPDATE
  ), told AS (
    UPDATE public.creation_plays c SET notified_plays = c.notified_plays + b.n
      FROM before b WHERE c.kind = b.k AND c.item_id = b.i
  )
  SELECT b.o, b.k, COALESCE(p.name, g.name), COALESCE(p.slug, g.slug), b.n
    FROM before b
    LEFT JOIN public.custom_pieces p ON b.k = 'piece' AND p.id = b.i
    LEFT JOIN public.published_games g ON b.k = 'game' AND g.id = b.i
   WHERE COALESCE(p.name, g.name) IS NOT NULL
   ORDER BY b.o, b.n DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_play_notices(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_play_notices(integer) TO service_role;

-- Rows nobody needs any more. Runs with the daily notice.
CREATE OR REPLACE FUNCTION public.tidy_player_email()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.email_subscribers
   WHERE confirmed_at IS NULL AND created_at < now() - interval '7 days';
  DELETE FROM public.rate_limits WHERE window_start < now() - interval '2 days';
$$;
REVOKE ALL ON FUNCTION public.tidy_player_email() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tidy_player_email() TO service_role;

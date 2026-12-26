-- Private games: a game with a page of its own that only its maker can see, before it is
-- shared with anyone. Only adds things, so it can run before the code that uses it.
--
-- The game itself is a set of locked files on the site. Each is unreadable without the key,
-- and the key is only in this table.

CREATE TABLE IF NOT EXISTS public.private_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  -- Paths on the site: {"cover": "/own/….bin", "parts": ["/own/….bin", …]}
  files jsonb NOT NULL,
  key text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS private_games_owner ON public.private_games (owner_id);
ALTER TABLE public.private_games ENABLE ROW LEVEL SECURITY;
-- Its maker reads it and nobody else does, not even staff. Nobody writes it from the site.
REVOKE ALL ON public.private_games FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.private_games TO authenticated;
GRANT ALL ON public.private_games TO service_role;
DROP POLICY IF EXISTS "Makers see their private games" ON public.private_games;
CREATE POLICY "Makers see their private games" ON public.private_games
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

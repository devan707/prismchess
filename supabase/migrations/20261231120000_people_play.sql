-- Emails for "it's your move" and "somebody challenged you", only for players who ask for them.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS turn_email_opt_in boolean NOT NULL DEFAULT false;

-- The game of the week. One row a week, by the Monday it starts. The server fills it in, or an admin picks.
CREATE TABLE IF NOT EXISTS public.weekly_games (
  week date PRIMARY KEY,
  game_id uuid NOT NULL REFERENCES public.published_games(id) ON DELETE CASCADE,
  picked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.weekly_games ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weekly_games FROM anon, authenticated;
GRANT ALL ON public.weekly_games TO service_role;
CREATE INDEX IF NOT EXISTS weekly_games_game_id_idx ON public.weekly_games (game_id);
CREATE INDEX IF NOT EXISTS weekly_games_picked_by_idx ON public.weekly_games (picked_by);

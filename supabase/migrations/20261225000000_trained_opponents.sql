-- The trained computer opponent that ships with a shared game.
-- Everyone who can see a game can play its opponent. Only the game's own maker
-- can add, change or remove it. What each player trains for themselves stays
-- on their device and never comes here.

CREATE TABLE IF NOT EXISTS public.game_opponents (
  game_id uuid PRIMARY KEY REFERENCES public.published_games(id) ON DELETE CASCADE,
  training jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT game_opponents_shape CHECK (jsonb_typeof(training) = 'object'),
  CONSTRAINT game_opponents_size CHECK (octet_length(training::text) <= 60000)
);

ALTER TABLE public.game_opponents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_opponents FROM anon, authenticated;
GRANT SELECT ON public.game_opponents TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.game_opponents TO authenticated;
GRANT ALL ON public.game_opponents TO service_role;

-- The inner look at the game follows that table's own rules, so the opponent
-- of a hidden game is hidden too.
DROP POLICY IF EXISTS game_opponents_read ON public.game_opponents;
CREATE POLICY game_opponents_read ON public.game_opponents
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.published_games g WHERE g.id = game_id));

DROP POLICY IF EXISTS game_opponents_maker_adds ON public.game_opponents;
CREATE POLICY game_opponents_maker_adds ON public.game_opponents
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.published_games g WHERE g.id = game_id AND g.author_id = auth.uid()));

DROP POLICY IF EXISTS game_opponents_maker_changes ON public.game_opponents;
CREATE POLICY game_opponents_maker_changes ON public.game_opponents
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.published_games g WHERE g.id = game_id AND g.author_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.published_games g WHERE g.id = game_id AND g.author_id = auth.uid()));

DROP POLICY IF EXISTS game_opponents_maker_removes ON public.game_opponents;
CREATE POLICY game_opponents_maker_removes ON public.game_opponents
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.published_games g WHERE g.id = game_id AND g.author_id = auth.uid()));

DROP TRIGGER IF EXISTS game_opponents_set_updated_at ON public.game_opponents;
CREATE TRIGGER game_opponents_set_updated_at BEFORE UPDATE ON public.game_opponents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- A player can pick one of their badges to show first beside their name.
ALTER TABLE public.player_badges ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false;
-- Never more than one for each player.
CREATE UNIQUE INDEX IF NOT EXISTS player_badges_one_featured ON public.player_badges (user_id) WHERE featured;

-- The only way to change the pick. Null takes it away. Players still can't change the table themselves.
CREATE OR REPLACE FUNCTION public.feature_badge(_badge text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
BEGIN
  IF me IS NULL OR public.is_guest() THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  -- Two taps at once wait for each other.
  PERFORM 1 FROM public.player_badges WHERE user_id = me ORDER BY badge FOR UPDATE;
  IF _badge IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.player_badges WHERE user_id = me AND badge = _badge) THEN
    RAISE EXCEPTION 'You don''t have that badge yet.';
  END IF;
  UPDATE public.player_badges SET featured = false WHERE user_id = me AND featured AND badge IS DISTINCT FROM _badge;
  UPDATE public.player_badges SET featured = true WHERE user_id = me AND badge = _badge AND NOT featured;
  RETURN _badge;
END;
$$;
REVOKE ALL ON FUNCTION public.feature_badge(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feature_badge(text) TO authenticated;

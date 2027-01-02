CREATE FUNCTION public.opponent_picture_checked() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  -- A drawn picture is shown to everyone who plays the game, so it only comes in through the server, which looks at it first.
  IF current_user IN ('anon', 'authenticated') AND jsonb_typeof(NEW.training) = 'object' AND NEW.training->>'face' LIKE 'data:%' THEN
    NEW.training := NEW.training - 'face';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.opponent_picture_checked() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER opponent_picture_checked BEFORE INSERT OR UPDATE ON public.game_opponents
  FOR EACH ROW EXECUTE FUNCTION public.opponent_picture_checked();
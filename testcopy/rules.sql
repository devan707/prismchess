-- Test copy only: stand-ins for the rules that live only in the real database. The shapes are the
-- same, the numbers and the word are made up. Runs before the files that need them.
CREATE OR REPLACE FUNCTION public.current_user_is_staff() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'moderator'::app_role) $$;
CREATE OR REPLACE FUNCTION public.current_user_suspended() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND suspended_until > now()) $$;

CREATE TABLE IF NOT EXISTS public.use_limits (what text NOT NULL, seconds int NOT NULL, most int NOT NULL, PRIMARY KEY (what, seconds));
ALTER TABLE public.use_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.use_limits FROM PUBLIC, anon, authenticated;
INSERT INTO public.use_limits VALUES ('game_comments', 60, 15), ('comment_likes', 60, 60), ('builtin_likes', 60, 60), ('share the same thing', 600, 2), ('picture_check', 86400, 500) ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.keep_to_limits() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE me uuid := auth.uid(); r record;
BEGIN
  IF me IS NULL OR public.current_user_is_staff() THEN RETURN NEW; END IF;
  FOR r IN SELECT * FROM public.use_limits WHERE what = TG_TABLE_NAME LOOP
    IF NOT public.take_rate_limit(concat_ws(':', 'use', r.what, r.seconds, me), r.most, r.seconds) THEN
      RAISE EXCEPTION 'That''s a lot at once. Try again in a few minutes.' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.no_slurs() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND to_jsonb(NEW)->>TG_ARGV[0] ~* '\mblorp\M' THEN
    RAISE EXCEPTION 'That has a word we don''t allow here. Take it out and try again.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'no_slurs' AND tgrelid = 'public.game_comments'::regclass) THEN
    CREATE TRIGGER no_slurs BEFORE INSERT OR UPDATE OF body ON public.game_comments FOR EACH ROW EXECUTE FUNCTION public.no_slurs('body');
  END IF; END $$;

ALTER TABLE public.forum_topics  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.forum_replies ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.game_comments ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.keep_hidden_flag() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.current_user_is_staff() THEN
    IF TG_OP = 'INSERT' THEN NEW.is_hidden := false; ELSE NEW.is_hidden := OLD.is_hidden; END IF;
  END IF;
  RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['forum_topics','forum_replies','game_comments'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS keep_hidden_flag ON public.%I', t);
    EXECUTE format('CREATE TRIGGER keep_hidden_flag BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.keep_hidden_flag()', t);
    EXECUTE format('DROP POLICY IF EXISTS "Hidden until looked at" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Hidden until looked at" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (NOT is_hidden OR author_id = auth.uid() OR public.current_user_is_staff())', t);
    EXECUTE format('DROP POLICY IF EXISTS "Hidden from visitors" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Hidden from visitors" ON public.%I AS RESTRICTIVE FOR SELECT TO anon USING (NOT is_hidden)', t);
  END LOOP;
END $$;

-- The forum gets a Help section that players can start topics in, and each player can take games off "Your games" on
-- Home. Can run twice. Replaces check_forum_post from 20270101010000_dark_prism_forum.sql.
CREATE OR REPLACE FUNCTION public.check_forum_post()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN NEW.edited_at := NULL;
  ELSIF NEW.body IS DISTINCT FROM OLD.body THEN NEW.edited_at := now();
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'moderator'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'forum_topics' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now(); NEW.last_activity_at := now();
      NEW.is_pinned := false; NEW.is_featured := false; NEW.is_announcement := false;
      NEW.category := CASE WHEN NEW.category IN ('dark-prism', 'help') THEN NEW.category END; NEW.update_kind := NULL; NEW.pictures := '[]'::jsonb;
      NEW.like_count := 0; NEW.reply_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.last_activity_at := OLD.last_activity_at;
      NEW.is_pinned := OLD.is_pinned; NEW.is_featured := OLD.is_featured; NEW.is_announcement := OLD.is_announcement;
      NEW.category := OLD.category; NEW.update_kind := OLD.update_kind; NEW.pictures := OLD.pictures;
      NEW.like_count := OLD.like_count; NEW.reply_count := OLD.reply_count;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now(); NEW.like_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.like_count := OLD.like_count; NEW.topic_id := OLD.topic_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- What a player took off "Your games". Nothing is deleted by it, and only they see the list. Guests keep theirs on the device.
CREATE TABLE IF NOT EXISTS public.your_games_off (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  games text[] NOT NULL DEFAULT '{}' CHECK (cardinality(games) <= 300 AND length(array_to_string(games, '')) <= 40000)
);
REVOKE ALL ON public.your_games_off FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.your_games_off TO authenticated;
GRANT ALL ON public.your_games_off TO service_role;
ALTER TABLE public.your_games_off ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Players keep their own list" ON public.your_games_off;
CREATE POLICY "Players keep their own list" ON public.your_games_off FOR ALL TO authenticated
  USING (auth.uid() = user_id AND NOT COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false))
  WITH CHECK (auth.uid() = user_id AND NOT COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false));

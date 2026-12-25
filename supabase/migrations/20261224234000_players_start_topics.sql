-- Players can start forum topics themselves. Before this, only staff could, and
-- a suggested topic went to a table that no page showed.
-- Runs after 20261224233000, which last set the list of things people can report.

ALTER TABLE public.forum_topics ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE public.forum_replies ADD COLUMN IF NOT EXISTS edited_at timestamptz;

DROP POLICY IF EXISTS topics_insert_admin ON public.forum_topics;
DROP POLICY IF EXISTS topics_insert_own ON public.forum_topics;
CREATE POLICY topics_insert_own ON public.forum_topics
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());

-- What a player's own post can hold, and how many they can make. Staff aren't limited.
CREATE OR REPLACE FUNCTION public.check_forum_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  recent int;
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
      SELECT count(*) INTO recent FROM public.forum_topics
      WHERE author_id = auth.uid() AND created_at > now() - interval '1 day';
      IF recent >= 5 THEN
        RAISE EXCEPTION 'You can start 5 topics a day. Try again tomorrow.' USING ERRCODE = 'P0001';
      END IF;
      NEW.created_at := now(); NEW.last_activity_at := now();
      NEW.is_pinned := false; NEW.is_featured := false; NEW.is_announcement := false;
      NEW.category := NULL; NEW.update_kind := NULL; NEW.pictures := '[]'::jsonb;
      NEW.like_count := 0; NEW.reply_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.last_activity_at := OLD.last_activity_at;
      NEW.is_pinned := OLD.is_pinned; NEW.is_featured := OLD.is_featured; NEW.is_announcement := OLD.is_announcement;
      NEW.category := OLD.category; NEW.update_kind := OLD.update_kind; NEW.pictures := OLD.pictures;
      NEW.like_count := OLD.like_count; NEW.reply_count := OLD.reply_count;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      SELECT count(*) INTO recent FROM public.forum_replies
      WHERE author_id = auth.uid() AND created_at > now() - interval '10 minutes';
      IF recent >= 10 THEN
        RAISE EXCEPTION 'That is a lot of replies at once. Try again in a few minutes.' USING ERRCODE = 'P0001';
      END IF;
      NEW.created_at := now(); NEW.like_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.like_count := OLD.like_count; NEW.topic_id := OLD.topic_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.check_forum_post() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS check_forum_post ON public.forum_topics;
CREATE TRIGGER check_forum_post BEFORE INSERT OR UPDATE ON public.forum_topics
  FOR EACH ROW EXECUTE FUNCTION public.check_forum_post();
DROP TRIGGER IF EXISTS check_forum_post ON public.forum_replies;
CREATE TRIGGER check_forum_post BEFORE INSERT OR UPDATE ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.check_forum_post();

-- A topic can be reported, like a reply.
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_target_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_target_type_check
  CHECK (target_type IN ('user','dm_message','match_message','comment','game','forum_topic','forum_reply','piece','cover','avatar'));

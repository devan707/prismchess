-- News can be planned, and the forum always shows what Home shows.
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS publish_at timestamptz;
COMMENT ON COLUMN public.announcements.publish_at IS 'When a draft goes out by itself. Empty once it is out.';

-- Older news has its own topic in Updates, without the mark for it.
UPDATE public.announcements a SET to_forum = true
  FROM public.forum_topics t WHERE t.id = a.forum_topic_id AND t.is_announcement AND NOT a.to_forum;

-- The one place that decides what an announcement's own thread looks like: published, it is there with the
-- same words and pin. Taken down, it is hidden with its replies kept. A thread that was only linked (to_forum
-- is off) is never touched.
CREATE OR REPLACE FUNCTION public.announce_in_forum() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  was_on boolean := false;
  was_pinned boolean := false;
  news text := CASE WHEN NEW.kind IN ('update', 'asked', 'spotlight', 'question') THEN NEW.kind END;
  who uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    was_on := OLD.active AND OLD.to_forum;
    was_pinned := OLD.pinned;
    IF NEW.active AND NOT OLD.active THEN NEW.published_at := now(); END IF;
  END IF;
  NEW.publish_at := CASE WHEN NOT NEW.active THEN date_trunc('minute', NEW.publish_at) END;

  IF NEW.active AND NEW.to_forum THEN
    IF NEW.forum_topic_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.forum_topics WHERE id = NEW.forum_topic_id) THEN
      UPDATE public.forum_topics SET title = NEW.title, body = NEW.body, pictures = NEW.pictures, is_announcement = true,
          category = CASE WHEN news IS NOT NULL THEN 'updates' END, update_kind = news,
          is_hidden = CASE WHEN was_on THEN is_hidden ELSE false END,
          is_pinned = CASE WHEN was_on AND NEW.pinned = was_pinned THEN is_pinned ELSE NEW.pinned END
        WHERE id = NEW.forum_topic_id;
    ELSE
      who := COALESCE(NEW.created_by, auth.uid(), (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1));
      INSERT INTO public.forum_topics (title, body, pictures, is_announcement, category, update_kind, is_pinned, author_id)
        VALUES (NEW.title, NEW.body, NEW.pictures, true, CASE WHEN news IS NOT NULL THEN 'updates' END, news, NEW.pinned, who)
        RETURNING id INTO NEW.forum_topic_id;
    END IF;
  ELSIF was_on AND NEW.forum_topic_id IS NOT NULL THEN
    UPDATE public.forum_topics SET is_hidden = true, is_pinned = false WHERE id = NEW.forum_topic_id;
  END IF;
  RETURN NEW;
END $$;

-- Everything whose time has come goes out.
CREATE OR REPLACE FUNCTION public.publish_due_announcements() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  UPDATE public.announcements SET active = true WHERE NOT active AND publish_at <= now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- One planned job for each planned announcement, and none when nothing is planned.
CREATE OR REPLACE FUNCTION public.plan_announcement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE job text := 'announce-' || COALESCE(NEW.id, OLD.id);
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.publish_at IS NOT NULL THEN
    BEGIN PERFORM cron.unschedule(job); EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.to_forum AND OLD.forum_topic_id IS NOT NULL THEN
      UPDATE public.forum_topics SET is_hidden = true, is_pinned = false WHERE id = OLD.forum_topic_id;
    END IF;
    RETURN OLD;
  END IF;
  IF NOT NEW.active AND NEW.publish_at IS NOT NULL THEN
    PERFORM cron.schedule(job, to_char(NEW.publish_at AT TIME ZONE 'UTC', 'FMMI FMHH24 FMDD FMMM') || ' *', 'SELECT public.publish_due_announcements()');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS announce_in_forum ON public.announcements;
CREATE TRIGGER announce_in_forum BEFORE INSERT OR UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.announce_in_forum();
DROP TRIGGER IF EXISTS plan_announcement ON public.announcements;
CREATE TRIGGER plan_announcement AFTER INSERT OR UPDATE OR DELETE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.plan_announcement();
REVOKE ALL ON FUNCTION public.announce_in_forum(), public.plan_announcement(), public.publish_due_announcements() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_due_announcements() TO service_role;

-- ── The forum as topics with threads ──
-- Which topic a thread is in. A board from someone's game has a topic of its own, so it doesn't bury the talk.
CREATE OR REPLACE FUNCTION public.forum_section(_category text, _board boolean) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT COALESCE(_category, CASE WHEN _board THEN 'moments' ELSE 'general' END)
$$;

-- What a visitor may read. _section empty: the latest of everything but news. Words are looked for in all of it.
CREATE OR REPLACE FUNCTION public.public_forum_threads(_section text DEFAULT NULL, _find text DEFAULT NULL, _sort text DEFAULT 'active', _offset integer DEFAULT 0, _limit integer DEFAULT 20)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH words AS (SELECT lower(w) AS w FROM regexp_split_to_table(left(COALESCE(_find, ''), 80), '\s+') w WHERE w <> '' LIMIT 6),
  plain AS (SELECT COALESCE(_sort, 'active') = 'active' AND NOT EXISTS (SELECT 1 FROM words) AS pins),
  picked AS (
    SELECT t.*, (SELECT count(*) FROM public.forum_replies r WHERE r.topic_id = t.id AND NOT public.forum_post_reported('forum_reply', r.id)) AS said
    FROM public.forum_topics t
    WHERE NOT public.forum_post_reported('forum_topic', t.id)
      AND CASE WHEN _section IS NULL THEN t.category IS DISTINCT FROM 'updates' OR EXISTS (SELECT 1 FROM words)
               WHEN _section = 'showcase-here' THEN t.category = 'showcase' AND (t.shared_game_id IS NOT NULL OR t.shared_piece_id IS NOT NULL OR t.shared_builtin_id IS NOT NULL OR t.shared_design IS NOT NULL)
               WHEN _section = 'showcase-test' THEN t.category = 'showcase' AND t.test_question IS NOT NULL
               ELSE public.forum_section(t.category, t.shared_position IS NOT NULL) = _section END
      AND NOT EXISTS (SELECT 1 FROM words WHERE position(w IN lower(public.blank_emails(t.title || ' ' || t.body))) = 0)
  ), page AS (
    SELECT p.*, row_number() OVER (ORDER BY (pins AND p.is_pinned) DESC,
        CASE WHEN _sort = 'replies' THEN p.said END DESC NULLS LAST,
        CASE WHEN _sort = 'new' THEN p.created_at ELSE p.last_activity_at END DESC, p.id) AS n
    FROM picked p CROSS JOIN plain WHERE _sort IS DISTINCT FROM 'open' OR p.said = 0
    ORDER BY n LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0)
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', t.id, 'title', public.blank_emails(t.title), 'author_name', public.forum_author_name(t.author_id),
      'reply_count', t.said, 'like_count', t.like_count, 'created_at', t.created_at, 'last_activity_at', t.last_activity_at,
      'is_pinned', t.is_pinned, 'is_featured', t.is_featured, 'test_question', public.blank_emails(t.test_question), 'pictures', t.pictures,
      'section', public.forum_section(t.category, t.shared_position IS NOT NULL),
      'shared_game_id', t.shared_game_id, 'shared_piece_id', t.shared_piece_id, 'shared_builtin_id', t.shared_builtin_id,
      'last_reply', (SELECT jsonb_build_object('name', public.forum_author_name(r.author_id), 'at', r.created_at) FROM public.forum_replies r
        WHERE r.topic_id = t.id AND NOT public.forum_post_reported('forum_reply', r.id) ORDER BY r.created_at DESC LIMIT 1)) ORDER BY n), '[]'::jsonb)
  FROM page t
$$;

-- Each topic with how many threads and replies it has, and its newest thread.
CREATE OR REPLACE FUNCTION public.forum_sections() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH seen AS (SELECT public.forum_section(t.category, t.shared_position IS NOT NULL) AS s, t.reply_count, t.last_activity_at
    FROM public.forum_topics t WHERE NOT public.forum_post_reported('forum_topic', t.id))
  SELECT COALESCE(jsonb_object_agg(s, jsonb_build_object('threads', threads, 'replies', replies, 'last', last)), '{}'::jsonb)
  FROM (SELECT s, count(*) AS threads, sum(reply_count) AS replies, max(last_activity_at) AS last FROM seen GROUP BY s) x
$$;

-- Who answered last in each of these, as far as the one who asks may see it.
CREATE OR REPLACE FUNCTION public.forum_last_replies(_ids uuid[]) RETURNS TABLE(topic_id uuid, author_id uuid, created_at timestamptz) LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT DISTINCT ON (r.topic_id) r.topic_id, r.author_id, r.created_at FROM public.forum_replies r WHERE r.topic_id = ANY(_ids[1:50]) ORDER BY r.topic_id, r.created_at DESC
$$;

REVOKE ALL ON FUNCTION public.forum_section(text, boolean), public.public_forum_threads(text, text, text, integer, integer), public.forum_sections(), public.forum_last_replies(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.forum_section(text, boolean) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.public_forum_threads(text, text, text, integer, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.forum_sections() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.forum_last_replies(uuid[]) TO authenticated, service_role;

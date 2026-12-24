-- Updates from the team: their own forum section, with pictures, and a card on
-- the home page. Also lets players report a forum reply, since updates invite replies.

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS pictures jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(pictures) = 'array' AND jsonb_array_length(pictures) <= 6),
  -- Kept on the row so a draft knows whether to open a topic once it's published.
  ADD COLUMN IF NOT EXISTS to_forum boolean NOT NULL DEFAULT false;

UPDATE public.announcements SET to_forum = true WHERE forum_topic_id IS NOT NULL;

ALTER TABLE public.forum_topics
  ADD COLUMN IF NOT EXISTS pictures jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(pictures) = 'array' AND jsonb_array_length(pictures) <= 6),
  ADD COLUMN IF NOT EXISTS update_kind text
    CHECK (update_kind IN ('update', 'asked', 'spotlight', 'question'));

-- The newest "What's new" post, for the home page. Signed-out visitors see it too,
-- so it returns only what the card shows. It stops showing after 45 days.
CREATE OR REPLACE FUNCTION public.latest_update()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', id, 'title', title, 'body', body, 'pictures', pictures,
    'cta_label', cta_label, 'cta_href', cta_href, 'kind', kind,
    'forum_topic_id', forum_topic_id, 'published_at', published_at)
  FROM public.announcements
  WHERE active AND kind = 'update' AND published_at > now() - interval '45 days'
  ORDER BY published_at DESC
  LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.latest_update() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.latest_update() TO anon, authenticated, service_role;

ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_target_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_target_type_check
  CHECK (target_type IN ('user','dm_message','match_message','comment','game','forum_reply'));

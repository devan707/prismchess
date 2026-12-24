-- Anyone can read the forum, with or without an account. The tables stay closed to
-- visitors: they get these two functions, which return only what a reader sees.
--
-- Never in the answer: ids of players, usernames, pictures of players, emails, who
-- liked what, or the rules of a game or piece. A name shows only if the player chose
-- one. A post that someone reported is left out until staff have looked at it, and an
-- email address someone typed into a post is blanked.

CREATE OR REPLACE FUNCTION public.blank_emails(_text text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT regexp_replace(_text, '[[:alnum:]._%+-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)+', '[email hidden]', 'g')
$$;
REVOKE ALL ON FUNCTION public.blank_emails(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.forum_author_name(_id uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE WHEN p.onboarded THEN public.blank_emails(COALESCE(NULLIF(btrim(p.display_name), ''), p.username)) ELSE 'New player' END
  FROM public.profiles p WHERE p.id = _id
$$;
REVOKE ALL ON FUNCTION public.forum_author_name(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.forum_post_reported(_type text, _id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.reports WHERE target_type = _type AND target_id = _id AND status = 'open')
$$;
REVOKE ALL ON FUNCTION public.forum_post_reported(text, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.public_forum_topics(_category text DEFAULT NULL, _offset int DEFAULT 0, _limit int DEFAULT 20)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(row ORDER BY n), '[]'::jsonb) FROM (
    SELECT row_number() OVER (ORDER BY t.is_pinned DESC, t.last_activity_at DESC, t.id) AS n,
      jsonb_build_object(
        'id', t.id, 'title', public.blank_emails(t.title), 'body', left(public.blank_emails(t.body), 600),
        'author_name', public.forum_author_name(t.author_id),
        'reply_count', (SELECT count(*) FROM public.forum_replies r
                        WHERE r.topic_id = t.id AND NOT public.forum_post_reported('forum_reply', r.id)),
        'like_count', t.like_count, 'last_activity_at', t.last_activity_at,
        'is_pinned', t.is_pinned, 'is_featured', t.is_featured, 'is_announcement', t.is_announcement,
        'update_kind', t.update_kind, 'shared_design_name', public.blank_emails(t.shared_design_name)) AS row
    FROM public.forum_topics t
    WHERE NOT public.forum_post_reported('forum_topic', t.id)
      AND CASE WHEN _category IS NULL THEN t.category IS DISTINCT FROM 'updates' ELSE t.category = _category END
    ORDER BY t.is_pinned DESC, t.last_activity_at DESC, t.id
    LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0)
  ) x
$$;

CREATE OR REPLACE FUNCTION public.public_forum_topic(_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', t.id, 'title', public.blank_emails(t.title), 'body', public.blank_emails(t.body), 'pictures', t.pictures,
    'author_name', public.forum_author_name(t.author_id),
    'created_at', t.created_at, 'edited', t.edited_at IS NOT NULL, 'like_count', t.like_count,
    'is_featured', t.is_featured, 'update_kind', t.update_kind, 'shared_design_name', public.blank_emails(t.shared_design_name),
    -- Only a piece that is public now. Its own page shows the rest.
    'shared_piece', (SELECT jsonb_build_object('slug', p.slug, 'name', p.name) FROM public.custom_pieces p
                     WHERE p.id = t.shared_piece_id AND p.visibility = 'public' AND NOT p.is_hidden),
    'replies', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'body', public.blank_emails(r.body), 'author_name', public.forum_author_name(r.author_id),
        'created_at', r.created_at, 'edited', r.edited_at IS NOT NULL, 'like_count', r.like_count) ORDER BY r.created_at)
      FROM (SELECT * FROM public.forum_replies WHERE topic_id = t.id ORDER BY created_at LIMIT 1000) r
      WHERE NOT public.forum_post_reported('forum_reply', r.id)), '[]'::jsonb))
  FROM public.forum_topics t
  WHERE t.id = _id AND NOT public.forum_post_reported('forum_topic', t.id)
$$;

REVOKE ALL ON FUNCTION public.public_forum_topics(text, int, int), public.public_forum_topic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_forum_topics(text, int, int), public.public_forum_topic(uuid) TO anon, authenticated, service_role;

-- Posts are public now, so a player picks a name and agrees to the terms before the first one.
CREATE OR REPLACE FUNCTION public.forum_needs_setup()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND onboarded) THEN
    RAISE EXCEPTION 'Finish setting up your account first. Then you can post.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.forum_needs_setup() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS forum_needs_setup ON public.forum_topics;
CREATE TRIGGER forum_needs_setup BEFORE INSERT ON public.forum_topics
  FOR EACH ROW EXECUTE FUNCTION public.forum_needs_setup();
DROP TRIGGER IF EXISTS forum_needs_setup ON public.forum_replies;
CREATE TRIGGER forum_needs_setup BEFORE INSERT ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.forum_needs_setup();

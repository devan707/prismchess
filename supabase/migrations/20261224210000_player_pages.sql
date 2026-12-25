-- Player pages: stats, shared pieces and games, and up to three favorites.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS show_stats boolean NOT NULL DEFAULT true;

CREATE TABLE public.profile_favorites (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
  kind text NOT NULL CHECK (kind IN ('piece', 'game')),
  item_id uuid NOT NULL,
  PRIMARY KEY (user_id, position),
  UNIQUE (user_id, kind, item_id)
);
ALTER TABLE public.profile_favorites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_favorites FROM anon, authenticated;
GRANT ALL ON public.profile_favorites TO service_role;

-- Replaces the caller's favorites, in the order given. Only things everyone
-- can see can be pinned.
CREATE OR REPLACE FUNCTION public.set_profile_favorites(_kinds text[], _ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  wanted integer := cardinality(_ids);
  allowed integer;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  IF cardinality(_kinds) IS DISTINCT FROM wanted OR wanted > 3 THEN
    RAISE EXCEPTION 'Pick up to three favorites.';
  END IF;
  SELECT count(*) INTO allowed
    FROM unnest(_kinds, _ids) AS f(kind, id)
   WHERE (f.kind = 'piece' AND EXISTS (
            SELECT 1 FROM public.custom_pieces p
             WHERE p.id = f.id AND p.visibility = 'public' AND NOT p.is_hidden))
      OR (f.kind = 'game' AND EXISTS (
            SELECT 1 FROM public.published_games g WHERE g.id = f.id AND NOT g.is_hidden));
  IF allowed <> wanted THEN RAISE EXCEPTION 'One of those is no longer public.'; END IF;

  DELETE FROM public.profile_favorites WHERE user_id = me;
  INSERT INTO public.profile_favorites (user_id, position, kind, item_id)
  SELECT me, f.position, f.kind, f.id
    FROM unnest(_kinds, _ids) WITH ORDINALITY AS f(kind, id, position);
END;
$$;
REVOKE ALL ON FUNCTION public.set_profile_favorites(text[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_profile_favorites(text[], uuid[]) TO authenticated;

-- Everything one player's page shows, and nothing else. Signed-in players only.
-- The name is left out until the player has chosen one, and the stats until
-- they have finished setup, or for as long as they keep them hidden.
CREATE OR REPLACE FUNCTION public.player_page(_username text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH who AS (
    SELECT p.*, p.id = auth.uid() AS is_me
      FROM public.profiles p WHERE p.username = _username
  ), solo AS (
    SELECT count(*) AS played,
           count(*) FILTER (WHERE s.result = s.human_color) AS won,
           count(*) FILTER (WHERE s.result = 'draw') AS drawn
      FROM public.solo_games s JOIN who ON s.user_id = who.id
  ), online AS (
    SELECT count(*) AS played,
           count(*) FILTER (WHERE m.result = CASE
             WHEN m.host_id = who.id THEN m.host_color
             WHEN m.host_color = 'w' THEN 'b' ELSE 'w' END) AS won,
           count(*) FILTER (WHERE m.result = 'draw') AS drawn
      FROM public.matches m JOIN who ON who.id IN (m.host_id, m.guest_id)
     WHERE m.status = 'finished'
  ), pieces AS (
    SELECT p.id, p.slug, p.name, p.def, p.image_url, p.like_count, p.created_at
      FROM public.custom_pieces p JOIN who ON p.author_id = who.id
     WHERE p.visibility = 'public' AND NOT p.is_hidden
  ), games AS (
    SELECT g.id, g.slug, g.name, g.description, g.design, g.like_count, g.comment_count, g.created_at
      FROM public.published_games g JOIN who ON g.author_id = who.id
     WHERE NOT g.is_hidden
  ), favorites AS (
    SELECT f.position, f.kind, f.item_id AS id,
           COALESCE(p.slug, g.slug) AS slug, COALESCE(p.name, g.name) AS name,
           p.def, p.image_url, g.design
      FROM public.profile_favorites f
      JOIN who ON f.user_id = who.id
      LEFT JOIN public.custom_pieces p
        ON f.kind = 'piece' AND p.id = f.item_id AND p.visibility = 'public' AND NOT p.is_hidden
      LEFT JOIN public.published_games g
        ON f.kind = 'game' AND g.id = f.item_id AND NOT g.is_hidden
     WHERE p.id IS NOT NULL OR g.id IS NOT NULL
  )
  SELECT jsonb_build_object(
    'profile', jsonb_build_object(
      'id', who.id,
      'username', who.username,
      'display_name', CASE WHEN who.onboarded THEN who.display_name END,
      'has_chosen_name', who.onboarded,
      'avatar', who.avatar,
      'avatar_url', CASE WHEN who.onboarded THEN who.avatar_url END,
      'joined', to_char(who.created_at, 'YYYY-MM')
    ),
    'stats_hidden', NOT who.show_stats,
    'stats', CASE WHEN who.is_me OR (who.show_stats AND who.onboarded) THEN jsonb_build_object(
      'played', solo.played + online.played,
      'won', solo.won + online.won,
      'drawn', solo.drawn + online.drawn
    ) END,
    'piece_count', (SELECT count(*) FROM pieces),
    'game_count', (SELECT count(*) FROM games),
    'pieces', (SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]')
                 FROM (SELECT * FROM pieces ORDER BY created_at DESC LIMIT 24) x),
    'games', (SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]')
                FROM (SELECT * FROM games ORDER BY created_at DESC LIMIT 24) x),
    'favorites', (SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.position), '[]') FROM favorites x)
  )
  FROM who, solo, online;
$$;
REVOKE ALL ON FUNCTION public.player_page(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.player_page(text) TO authenticated;

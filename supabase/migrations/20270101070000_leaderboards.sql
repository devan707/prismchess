-- Leaderboards: points, makers and Dark Prism. Who's online, as a number. Can run twice.

-- ── Who's here ───────────────────────────────────────────────────────────
-- An account's id, or a one-way mark for a visitor, and when they were last seen. Gone after an hour.
CREATE TABLE IF NOT EXISTS public.here_now (
  who text PRIMARY KEY CHECK (length(who) BETWEEN 1 AND 64),
  seen_at timestamptz NOT NULL DEFAULT now()
);
-- Only the game's own server reads and writes it.
ALTER TABLE public.here_now ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.here_now FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.here_now TO service_role;

CREATE OR REPLACE FUNCTION public.im_here(_who text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  DELETE FROM public.here_now WHERE seen_at < now() - interval '1 hour';
  INSERT INTO public.here_now (who) VALUES (_who) ON CONFLICT (who) DO UPDATE SET seen_at = now();
$$;

-- Everybody with a finished account, and everybody seen in the last 6 minutes (pages say so every 4).
CREATE OR REPLACE FUNCTION public.player_counts()
RETURNS TABLE(players integer, online integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT (SELECT count(*)::integer FROM public.profiles p JOIN auth.users u ON u.id = p.id
           WHERE p.onboarded AND u.is_anonymous IS NOT TRUE AND NOT public.is_former(p.id)
             AND NOT EXISTS (SELECT 1 FROM public.npcs n WHERE n.id = p.id)),
         (SELECT count(*)::integer FROM public.here_now h WHERE h.seen_at > now() - interval '6 minutes')
$$;

-- ── Turns and times the server has checked ───────────────────────────────
-- tries, wins, turns and ms come from the player's device and are only for their own screen. These two are for
-- everybody: the server counted the turns while it played the win over, and the time had to be possible.
ALTER TABLE public.quest_records ADD COLUMN IF NOT EXISTS sure_turns integer CHECK (sure_turns > 0);
ALTER TABLE public.quest_records ADD COLUMN IF NOT EXISTS sure_ms integer CHECK (sure_ms > 0);
CREATE INDEX IF NOT EXISTS quest_records_sure ON public.quest_records (quest, level) WHERE sure_turns IS NOT NULL;

CREATE OR REPLACE FUNCTION public.keep_best(_user uuid, _quest text, _level text, _turns integer, _ms integer)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  INSERT INTO public.quest_records AS r (user_id, quest, level, sure_turns, sure_ms) VALUES (_user, _quest, _level, _turns, _ms)
    ON CONFLICT (user_id, quest, level) DO UPDATE SET sure_turns = least(r.sure_turns, excluded.sure_turns), sure_ms = least(r.sure_ms, excluded.sure_ms)
$$;

-- ── The boards ───────────────────────────────────────────────────────────
-- Not on them: guests, NPCs, whoever left, whoever is suspended, whoever hides their stats, and staff unless asked for.
CREATE OR REPLACE FUNCTION public.on_boards(_staff boolean DEFAULT false)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id
   WHERE p.onboarded AND p.show_stats AND u.is_anonymous IS NOT TRUE AND NOT public.is_former(p.id)
     AND (p.suspended_until IS NULL OR p.suspended_until <= now())
     AND NOT EXISTS (SELECT 1 FROM public.npcs n WHERE n.id = p.id)
     AND (_staff OR NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role IN ('admin', 'moderator')))
$$;

-- points: score is points. makers: plays of their shared games, then likes, from 10 plays on.
-- quests: how many quests they won, then how many prizes (_badges, one for each level of each quest), then who was first.
-- The first _most, and _me wherever they stand. Equals share a place. total is how many are on the board.
CREATE OR REPLACE FUNCTION public.leaders(_board text, _badges text[] DEFAULT '{}', _me uuid DEFAULT NULL, _most integer DEFAULT 25, _staff boolean DEFAULT false)
RETURNS TABLE(place integer, user_id uuid, score integer, more integer, total integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH all_of_them (who, a, b, at) AS (
    SELECT l.user_id, l.points, 0, NULL::timestamptz FROM public.player_levels l WHERE _board = 'points' AND l.points > 0
    UNION ALL
    SELECT g.author_id, sum(g.play_count)::integer, sum(g.like_count)::integer, NULL FROM public.published_games g
     WHERE _board = 'makers' AND NOT g.is_hidden GROUP BY g.author_id HAVING sum(g.play_count) >= 10
    UNION ALL
    SELECT b.user_id, count(DISTINCT regexp_replace(b.badge, '-[a-z]+$', ''))::integer, count(*)::integer, max(b.earned_at) FROM public.player_badges b
     WHERE _board = 'quests' AND b.badge = ANY (_badges) GROUP BY b.user_id
  ), placed AS (
    SELECT (rank() OVER (ORDER BY a DESC, b DESC, at))::integer AS place, row_number() OVER (ORDER BY a DESC, b DESC, at, who) AS n,
           who, a, b, (count(*) OVER ())::integer AS total
      FROM all_of_them WHERE who IN (SELECT public.on_boards(_staff))
  )
  SELECT p.place, p.who, p.a, p.b, p.total FROM placed p WHERE p.n <= LEAST(GREATEST(_most, 1), 100) OR p.who = _me ORDER BY p.n
$$;

-- The fewest turns or the best time on one level. score is what it's about, more is the other one.
CREATE OR REPLACE FUNCTION public.quest_best(_quest text, _level text, _by text, _me uuid DEFAULT NULL, _most integer DEFAULT 25, _staff boolean DEFAULT false)
RETURNS TABLE(place integer, user_id uuid, score integer, more integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH placed AS (
    SELECT (rank() OVER (ORDER BY x.a))::integer AS place, row_number() OVER (ORDER BY x.a, x.who) AS n, x.* FROM (
      SELECT r.user_id AS who, CASE WHEN _by = 'time' THEN r.sure_ms ELSE r.sure_turns END AS a, CASE WHEN _by = 'time' THEN r.sure_turns ELSE r.sure_ms END AS b
        FROM public.quest_records r WHERE r.quest = _quest AND r.level = _level) x
     WHERE x.a IS NOT NULL AND x.who IN (SELECT public.on_boards(_staff))
  )
  SELECT p.place, p.who, p.a, p.b FROM placed p WHERE p.n <= LEAST(GREATEST(_most, 1), 100) OR p.who = _me ORDER BY p.n
$$;

REVOKE ALL ON FUNCTION public.im_here(text), public.player_counts(), public.keep_best(uuid, text, text, integer, integer), public.on_boards(boolean),
  public.leaders(text, text[], uuid, integer, boolean), public.quest_best(text, text, text, uuid, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.im_here(text), public.player_counts(), public.keep_best(uuid, text, text, integer, integer), public.on_boards(boolean),
  public.leaders(text, text[], uuid, integer, boolean), public.quest_best(text, text, text, uuid, integer, boolean) TO service_role;

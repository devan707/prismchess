-- Badges: small pictures a player earns and keeps. They show on the player's page and by
-- their name in the forum. Only adds things, so it can run before the code that uses it.
--
-- A new badge is a row in public.badges plus its name and picture in src/lib/badges.ts.

CREATE TABLE IF NOT EXISTS public.badges (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,60}$'),
  -- Badges of one gift go together: a player picks one of them. Null for a badge that
  -- players can't claim themselves.
  gift text CHECK (gift ~ '^[a-z0-9-]{1,60}$'),
  -- When it can be claimed. Without both, never.
  claim_from timestamptz,
  claim_until timestamptz,
  UNIQUE (id, gift)
);
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.badges FROM anon, authenticated;
GRANT ALL ON public.badges TO service_role;

CREATE TABLE IF NOT EXISTS public.player_badges (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge text NOT NULL REFERENCES public.badges(id),
  gift text,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge),
  -- The gift always matches the badge, and nobody gets two from one gift.
  FOREIGN KEY (badge, gift) REFERENCES public.badges(id, gift),
  UNIQUE (user_id, gift)
);
ALTER TABLE public.player_badges ENABLE ROW LEVEL SECURITY;
-- Players read them and nothing else. The only way in is claim_badge.
REVOKE ALL ON public.player_badges FROM anon, authenticated;
GRANT SELECT ON public.player_badges TO authenticated;
GRANT ALL ON public.player_badges TO service_role;
DROP POLICY IF EXISTS "Players see badges" ON public.player_badges;
CREATE POLICY "Players see badges" ON public.player_badges
  FOR SELECT TO authenticated USING (true);

-- Christmas 2026. The present shows Dec 25 to Jan 1 on the player's own calendar, so this
-- opens when Dec 25 starts in the first time zone. It closes a week after Jan 1 ends in the
-- last one, so a visitor who won one has time to make an account.
INSERT INTO public.badges (id, gift, claim_from, claim_until) VALUES
  ('christmas-2026-santa',   'christmas-2026', '2026-12-24 10:00+00', '2027-01-09 12:00+00'),
  ('christmas-2026-krampus', 'christmas-2026', '2026-12-24 10:00+00', '2027-01-09 12:00+00'),
  ('christmas-2026-bell',    'christmas-2026', '2026-12-24 10:00+00', '2027-01-09 12:00+00')
ON CONFLICT (id) DO NOTHING;

-- Keeps one badge of a gift for the caller, for good. Answers with the badge they have from
-- that gift, which is the earlier one if they already picked. Null when the badge doesn't
-- exist or isn't being given out now.
CREATE OR REPLACE FUNCTION public.claim_badge(_badge text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  from_gift text;
  held text;
BEGIN
  IF me IS NULL OR public.is_guest() THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = me AND onboarded) THEN
    RAISE EXCEPTION 'Finish setting up your account first.';
  END IF;
  SELECT b.gift INTO from_gift FROM public.badges b
   WHERE b.id = _badge AND b.gift IS NOT NULL AND now() >= b.claim_from AND now() < b.claim_until;
  IF from_gift IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.player_badges (user_id, badge, gift) VALUES (me, _badge, from_gift)
    ON CONFLICT DO NOTHING;
  SELECT p.badge INTO held FROM public.player_badges p WHERE p.user_id = me AND p.gift = from_gift;
  RETURN held;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_badge(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_badge(text) TO authenticated;

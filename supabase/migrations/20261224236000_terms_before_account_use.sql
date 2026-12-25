-- An account can't make, post or save anything until its player accepts the
-- terms. Google makes the account on first sign-in, before anyone has ticked a
-- box.
--
-- Guests are left as they were: they play by link without an account. Players who
-- finished setup count as having accepted. Blocking, reporting, deleting your own
-- things and the setup page itself always work.

CREATE OR REPLACE FUNCTION public.has_accepted_terms()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT public.is_guest() OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND (onboarded OR tos_accepted_at IS NOT NULL)
  )
$$;
REVOKE EXECUTE ON FUNCTION public.has_accepted_terms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_accepted_terms() TO authenticated, service_role;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'custom_pieces','piece_likes','piece_ability_requests',
    'published_games','game_likes','game_comments',
    'forum_topics','forum_replies','forum_likes','topic_suggestions',
    'friendships','dm_threads','dm_messages','match_chat_messages',
    'matches','solo_games'
  ] LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('DROP POLICY IF EXISTS "Terms come first" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Terms come first" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.has_accepted_terms())', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Terms come first" ON storage.objects;
CREATE POLICY "Terms come first" ON storage.objects
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.has_accepted_terms());

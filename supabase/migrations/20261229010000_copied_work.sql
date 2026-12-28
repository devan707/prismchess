-- "Someone copied my work" on the support form, and a closed account that stays closed.
-- Safe to run twice. Run it before the code.
BEGIN;

ALTER TABLE public.support_messages DROP CONSTRAINT IF EXISTS support_messages_topic_check;
ALTER TABLE public.support_messages ADD CONSTRAINT support_messages_topic_check
  CHECK (topic IN ('bug', 'idea', 'account', 'copyright', 'other'));

-- A suspended player couldn't post anything new, but could still change what they had posted.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['published_games','custom_pieces','forum_topics','forum_replies','game_comments'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "No changes while suspended" ON public.%I', t);
    EXECUTE format('CREATE POLICY "No changes while suspended" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT public.current_user_suspended())', t);
  END LOOP;
END $$;

COMMIT;

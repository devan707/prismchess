-- Account, message and online play rules. Ran on the live game on 2026-12-24.
BEGIN;

CREATE OR REPLACE FUNCTION public.current_user_suspended()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND suspended_until > now())
$$;
REVOKE ALL ON FUNCTION public.current_user_suspended() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_suspended() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.keep_admin_columns()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.is_founder := false; NEW.suspended_until := NULL;
  ELSE NEW.is_founder := OLD.is_founder; NEW.suspended_until := OLD.suspended_until; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS aa_keep_admin_columns ON public.profiles;
CREATE TRIGGER aa_keep_admin_columns BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.keep_admin_columns();

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['friendships','dm_threads','dm_messages','match_chat_messages','game_comments','forum_topics','forum_replies','published_games','custom_pieces','matches','topic_suggestions'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Not while suspended" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Not while suspended" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.current_user_suspended())', t);
  END LOOP;
END $$;

ALTER FUNCTION public.bump_dm_thread() SECURITY DEFINER;
REVOKE EXECUTE ON FUNCTION public.bump_dm_thread() FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "DM msgs update read" ON public.dm_messages;
CREATE POLICY "DM msgs update read" ON public.dm_messages FOR UPDATE TO authenticated
  USING (sender_id <> auth.uid() AND EXISTS (SELECT 1 FROM public.dm_threads t WHERE t.id = thread_id AND (t.user_a = auth.uid() OR t.user_b = auth.uid())))
  WITH CHECK (sender_id <> auth.uid());
REVOKE UPDATE ON public.dm_messages FROM anon, authenticated;
GRANT UPDATE (read_at) ON public.dm_messages TO authenticated;
REVOKE UPDATE ON public.dm_threads FROM anon, authenticated;

DROP POLICY IF EXISTS "New matches start open" ON public.matches;
CREATE POLICY "New matches start open" ON public.matches AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (status = 'open' AND guest_id IS NULL AND result IS NULL);

COMMIT;

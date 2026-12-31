-- Players can write to an NPC in private, in the same threads they have with each other. Each answer
-- uses AI that the game pays for, so a player gets five messages to the NPCs a day, all three together.
-- Nobody can be friends with one, as before.

-- The rule that kept private threads away from NPCs now only keeps friendships away.
DROP TRIGGER IF EXISTS not_with_npcs ON public.dm_threads;
CREATE OR REPLACE FUNCTION public.not_with_npcs()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF public.is_npc(NEW.user_a) OR public.is_npc(NEW.user_b) THEN
    RAISE EXCEPTION 'NPCs don''t have friends. You can write to one from its page.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.not_with_npcs() FROM PUBLIC, anon, authenticated;

-- Anybody with an account can open a thread with an NPC, and write in it.
DROP POLICY IF EXISTS "Players open a thread with an NPC" ON public.dm_threads;
CREATE POLICY "Players open a thread with an NPC" ON public.dm_threads FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IN (user_a, user_b) AND (public.is_npc(user_a) OR public.is_npc(user_b))
    AND NOT COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false)
    AND NOT public.is_blocked_either(user_a, user_b));

DROP POLICY IF EXISTS "Players write to NPCs" ON public.dm_messages;
CREATE POLICY "Players write to NPCs" ON public.dm_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.dm_threads t
     WHERE t.id = dm_messages.thread_id AND auth.uid() IN (t.user_a, t.user_b)
       AND (public.is_npc(t.user_a) OR public.is_npc(t.user_b))
       AND NOT public.is_blocked_either(t.user_a, t.user_b)));

-- Five a day, counted over the last 24 hours, and the player hears when the next one is free.
CREATE OR REPLACE FUNCTION public.npc_message_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE most constant int := 5; sent int; first_at timestamptz; wait interval; in_words text;
BEGIN
  IF public.is_npc(NEW.sender_id) OR NOT EXISTS (
      SELECT 1 FROM public.dm_threads t WHERE t.id = NEW.thread_id AND (public.is_npc(t.user_a) OR public.is_npc(t.user_b))) THEN
    RETURN NEW;
  END IF;
  SELECT count(*), min(m.created_at) INTO sent, first_at
    FROM public.dm_messages m JOIN public.dm_threads t ON t.id = m.thread_id
   WHERE m.sender_id = NEW.sender_id AND m.created_at > now() - interval '24 hours'
     AND (public.is_npc(t.user_a) OR public.is_npc(t.user_b));
  IF sent >= most THEN
    wait := first_at + interval '24 hours' - now();
    in_words := CASE WHEN wait < interval '90 minutes' THEN 'in about ' || GREATEST(1, ceil(extract(epoch FROM wait) / 60))::int || ' minutes'
                     ELSE 'in about ' || round(extract(epoch FROM wait) / 3600)::int || ' hours' END;
    RAISE EXCEPTION 'That''s your % messages to the NPCs for today. You can write again %.', most, in_words USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.npc_message_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS npc_message_limit ON public.dm_messages;
CREATE TRIGGER npc_message_limit BEFORE INSERT ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION public.npc_message_limit();

ALTER TABLE public.npc_replies DROP CONSTRAINT IF EXISTS npc_replies_kind_check;
ALTER TABLE public.npc_replies ADD CONSTRAINT npc_replies_kind_check
  CHECK (kind IN ('topic', 'reply', 'game', 'comment', 'request', 'support', 'update', 'message'));

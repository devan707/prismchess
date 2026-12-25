-- Staff can message any player, for example to answer a piece request, but the
-- player could only write back to friends and opponents. Now a player can answer
-- a conversation in which staff wrote to them. A block still stops both sides.

CREATE OR REPLACE FUNCTION public.staff_wrote_to_me(_thread_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.dm_threads t
    JOIN public.dm_messages m ON m.thread_id = t.id
    WHERE t.id = _thread_id
      AND auth.uid() IN (t.user_a, t.user_b)
      AND m.sender_id <> auth.uid()
      AND (public.has_role(m.sender_id, 'admin') OR public.has_role(m.sender_id, 'moderator'))
  )
$$;
REVOKE EXECUTE ON FUNCTION public.staff_wrote_to_me(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_wrote_to_me(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Players answer staff" ON public.dm_messages;
CREATE POLICY "Players answer staff" ON public.dm_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.staff_wrote_to_me(thread_id)
    AND EXISTS (
      SELECT 1 FROM public.dm_threads t
      WHERE t.id = thread_id
        AND (t.user_a = auth.uid() OR t.user_b = auth.uid())
        AND NOT public.is_blocked_either(t.user_a, t.user_b)
    )
  );

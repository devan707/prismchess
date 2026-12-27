-- Online games: notices show up at once, and a chat stays with the two who had it.
-- Only adds. The version before this one works with it, and ignores it.

-- A new notice reaches an open page right away. Each player still sees only their own.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;

-- Someone can back out before the start, and then another player takes the seat. What was
-- said before they sat down isn't theirs to read. (started_at is when the seat was taken.)
CREATE OR REPLACE FUNCTION public.said_since_joined(_match_id uuid, _at timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.matches m
    WHERE m.id = _match_id AND m.guest_id = auth.uid() AND m.started_at IS NOT NULL AND _at < m.started_at
  );
$$;
REVOKE EXECUTE ON FUNCTION public.said_since_joined(uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.said_since_joined(uuid, timestamptz) TO authenticated, service_role;

DROP POLICY IF EXISTS "Match chat only since you joined" ON public.match_chat_messages;
CREATE POLICY "Match chat only since you joined" ON public.match_chat_messages
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.said_since_joined(match_id, created_at));

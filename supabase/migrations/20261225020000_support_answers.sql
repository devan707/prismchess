-- Answers to support messages, and a link to the forum topic a message was also posted as.
-- Only adds things, so it can run before the code that uses it goes out.

ALTER TABLE public.support_messages
  -- For someone without an account: the hash of a random key only their device has.
  -- The key itself is never stored here.
  ADD COLUMN IF NOT EXISTS reply_key_hash text UNIQUE CHECK (reply_key_hash ~ '^[0-9a-f]{64}$'),
  -- Until when that key still opens the answer.
  ADD COLUMN IF NOT EXISTS reply_until timestamptz,
  ADD COLUMN IF NOT EXISTS forum_topic_id uuid REFERENCES public.forum_topics(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.support_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.support_messages(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  -- 'account': a message in the game. 'device': shown on the device it was sent from.
  via text NOT NULL CHECK (via IN ('account', 'device')),
  sent_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- When it was opened. Only known for 'device'.
  seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_answers_message_idx ON public.support_answers (message_id, created_at);
ALTER TABLE public.support_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_answers FROM anon, authenticated;
GRANT SELECT, INSERT ON public.support_answers TO authenticated;
GRANT ALL ON public.support_answers TO service_role;
DROP POLICY IF EXISTS "Admins read support answers" ON public.support_answers;
CREATE POLICY "Admins read support answers" ON public.support_answers
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Admins write support answers" ON public.support_answers;
CREATE POLICY "Admins write support answers" ON public.support_answers
  FOR INSERT TO authenticated
  WITH CHECK (sent_by = auth.uid() AND seen_at IS NULL AND public.has_role(auth.uid(), 'admin'::app_role));

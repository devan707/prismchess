-- Popular goes by what people really play, and the owner can talk with the NPCs. Can run twice.

-- ── Popular ──────────────────────────────────────────────────────────────
-- A play is 1 point, a comment or a rating 3, a like 5. A game needs 10 plays by 5 different people.
CREATE OR REPLACE FUNCTION public.popular_games(_most integer DEFAULT 10)
RETURNS TABLE(id uuid, points integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT g.id, g.play_count + 5 * g.like_count + 3 * (g.comment_count + g.rating_count)
    FROM public.published_games g
   WHERE NOT g.is_hidden AND g.play_count >= 10
     AND (SELECT count(*) FROM public.game_people p WHERE p.game_id = g.id) >= 5
   ORDER BY 2 DESC, g.play_count DESC, g.id LIMIT LEAST(GREATEST(_most, 1), 50)
$$;
-- Who played with a piece isn't kept, so that one goes by plays alone.
CREATE OR REPLACE FUNCTION public.popular_pieces(_most integer DEFAULT 10)
RETURNS TABLE(id uuid, points integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT p.id, p.play_count + 5 * p.like_count + 3 * p.comment_count
    FROM public.custom_pieces p
   WHERE p.visibility = 'public' AND NOT p.is_hidden AND p.play_count >= 10
   ORDER BY 2 DESC, p.play_count DESC, p.id LIMIT LEAST(GREATEST(_most, 1), 50)
$$;
REVOKE ALL ON FUNCTION public.popular_games(integer), public.popular_pieces(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.popular_games(integer), public.popular_pieces(integer) TO service_role;

-- ── Talking with the NPCs ────────────────────────────────────────────────
-- The conversation itself is an ordinary private one, in dm_messages. An admin isn't held to 5 messages a day.
DO $do$ DECLARE
  def text := pg_get_functiondef('public.npc_message_limit()'::regprocedure);
  line text := '  IF public.is_npc(NEW.sender_id) OR NOT EXISTS (';
BEGIN
  IF def LIKE '%r.role = ''admin''%' THEN RETURN; END IF;
  IF position(line IN def) = 0 THEN RAISE EXCEPTION 'npc_message_limit isn''t what this expects.'; END IF;
  EXECUTE replace(def, line, '  IF EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = NEW.sender_id AND r.role = ''admin'') THEN RETURN NEW; END IF;' || E'\n' || line);
END $do$;

-- Something the owner had it write. Besides answers that can be a new topic, or a private message to a player.
ALTER TABLE public.npc_replies ADD COLUMN IF NOT EXISTS asked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.npc_replies DROP CONSTRAINT IF EXISTS npc_replies_kind_check;
ALTER TABLE public.npc_replies ADD CONSTRAINT npc_replies_kind_check
  CHECK (kind IN ('topic', 'reply', 'game', 'comment', 'request', 'support', 'update', 'message', 'new_topic', 'letter'));

-- What goes with a message in that conversation: the draft it's about, or a rule that came of it.
CREATE TABLE IF NOT EXISTS public.npc_chat_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.dm_messages(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.npc_replies(id) ON DELETE CASCADE,
  rule_id uuid REFERENCES public.npc_rules(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(reply_id, rule_id) = 1)
);
CREATE INDEX IF NOT EXISTS npc_chat_cards_message ON public.npc_chat_cards (message_id);
CREATE INDEX IF NOT EXISTS npc_chat_cards_reply ON public.npc_chat_cards (reply_id);
CREATE INDEX IF NOT EXISTS npc_chat_cards_rule ON public.npc_chat_cards (rule_id);
-- Only the game's own server reads and writes it.
ALTER TABLE public.npc_chat_cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.npc_chat_cards FROM anon, authenticated;
GRANT ALL ON public.npc_chat_cards TO service_role;

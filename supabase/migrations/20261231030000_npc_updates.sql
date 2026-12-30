-- The NPCs post small updates in the forum's Updates section: the Blacksmith about pieces and the piece
-- maker, the Gatekeeper about sharing, the Purple Jester about the forum, the feed and quests. Somebody
-- on the staff writes each one or reads it first.
ALTER TABLE public.npc_replies ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE public.npc_replies DROP CONSTRAINT IF EXISTS npc_replies_kind_check;
ALTER TABLE public.npc_replies ADD CONSTRAINT npc_replies_kind_check
  CHECK (kind IN ('topic', 'reply', 'game', 'comment', 'request', 'support', 'update'));

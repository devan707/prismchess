-- What the staff teach an NPC for good: rules for everything it writes, and lines of its own they found funny.
-- It's kept with the NPC, not with a reply, so it stays when a player leaves or newer notes come. Can run twice.
-- Only the server reads this table.
ALTER TABLE public.npcs ADD COLUMN IF NOT EXISTS learned jsonb NOT NULL DEFAULT '{}'::jsonb;

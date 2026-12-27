-- The chest for winning Dungeon Raid on Impossible. Only adds one row, so it can run before the
-- code that uses it, and has to. Like the other chests only the server gives it out.
INSERT INTO public.badges (id, gift, claim_from, claim_until) VALUES
  ('dungeon-raid-impossible', NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

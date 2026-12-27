-- Chests: the badges for winning Dungeon Raid, one for each level. Only adds three rows, so it
-- can run before the code that uses it.
--
-- They have no gift and no days, so claim_badge never gives them out. Only the server does,
-- after it has played the raid over. Their names and pictures are in src/lib/badges.ts.
INSERT INTO public.badges (id, gift, claim_from, claim_until) VALUES
  ('dungeon-raid-easy',   NULL, NULL, NULL),
  ('dungeon-raid-normal', NULL, NULL, NULL),
  ('dungeon-raid-hard',   NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

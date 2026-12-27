-- The Escape, a second quest: its three keys, and the row that lets players like it and talk about it.
-- Only adds rows, so it can run before the code that uses it. See 20261227020000 and 20261227070000.
-- Going back: nothing to undo here. Unused rows change nothing.
INSERT INTO public.badges (id, gift, claim_from, claim_until) VALUES
  ('the-escape-easy',   NULL, NULL, NULL),
  ('the-escape-normal', NULL, NULL, NULL),
  ('the-escape-hard',   NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builtin_games (id) VALUES ('the-escape') ON CONFLICT (id) DO NOTHING;

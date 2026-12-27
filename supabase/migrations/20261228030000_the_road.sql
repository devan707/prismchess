-- The Road, a third quest: its three shields, and the row that lets players like it and talk about it.
-- Only adds rows, so it can run before the code that uses it. See 20261228010000_the_escape.sql.
-- Going back: nothing to undo here. Unused rows change nothing.
INSERT INTO public.badges (id, gift, claim_from, claim_until) VALUES
  ('the-road-easy',   NULL, NULL, NULL),
  ('the-road-normal', NULL, NULL, NULL),
  ('the-road-hard',   NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builtin_games (id) VALUES ('the-road') ON CONFLICT (id) DO NOTHING;

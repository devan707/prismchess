-- The Castle's five stops: their prizes, and the rows that let players like them and talk about them.
-- Only adds rows, so it can run before the code that uses it. See 20261228060000_the_road.sql.
-- Going back: nothing to undo here. Unused rows change nothing.
INSERT INTO public.badges (id, gift, claim_from, claim_until) VALUES
  ('the-locked-hall-easy', NULL, NULL, NULL),
  ('the-locked-hall-normal', NULL, NULL, NULL),
  ('the-locked-hall-hard', NULL, NULL, NULL),
  ('the-courtyard-easy', NULL, NULL, NULL),
  ('the-courtyard-normal', NULL, NULL, NULL),
  ('the-courtyard-hard', NULL, NULL, NULL),
  ('the-doorkeepers-easy', NULL, NULL, NULL),
  ('the-doorkeepers-normal', NULL, NULL, NULL),
  ('the-doorkeepers-hard', NULL, NULL, NULL),
  ('the-throne-room-easy', NULL, NULL, NULL),
  ('the-throne-room-normal', NULL, NULL, NULL),
  ('the-throne-room-hard', NULL, NULL, NULL),
  ('the-throne-room-impossible', NULL, NULL, NULL),
  ('the-roof-easy', NULL, NULL, NULL),
  ('the-roof-normal', NULL, NULL, NULL),
  ('the-roof-hard', NULL, NULL, NULL),
  ('the-roof-impossible', NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builtin_games (id) VALUES
  ('the-locked-hall'), ('the-courtyard'), ('the-doorkeepers'), ('the-throne-room'), ('the-roof')
ON CONFLICT (id) DO NOTHING;

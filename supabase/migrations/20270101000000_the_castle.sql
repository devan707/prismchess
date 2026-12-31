-- The Castle's five stops: their prizes, and the rows that let players like them and talk about them.
-- Only adds rows, so it can run before the code that uses it. See 20261228060000_the_road.sql.
-- Going back: nothing to undo here. Unused rows change nothing.
INSERT INTO public.badges (id, gift, claim_from, claim_until)
SELECT q || '-' || l, NULL, NULL, NULL
FROM unnest(ARRAY['the-locked-hall', 'the-courtyard', 'the-doorkeepers', 'the-throne-room', 'the-roof']) q,
     unnest(ARRAY['easy', 'normal', 'hard', 'impossible']) l
WHERE l <> 'impossible' OR q IN ('the-throne-room', 'the-roof')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builtin_games (id) VALUES
  ('the-locked-hall'), ('the-courtyard'), ('the-doorkeepers'), ('the-throne-room'), ('the-roof')
ON CONFLICT (id) DO NOTHING;

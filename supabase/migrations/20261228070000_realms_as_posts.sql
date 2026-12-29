-- Likes and comments for a realm, on its map, kept the way our own games' and quests' are: only its row is new.
-- Every realm in src/quests/realms.ts needs one: tests/realms.test.ts checks that.
-- Going back: nothing to undo here. An unused row changes nothing.
INSERT INTO public.builtin_games (id) VALUES ('dark-prism') ON CONFLICT (id) DO NOTHING;

-- Likes and comments for a quest, kept the way our own games' are: only its row is new.
-- Every quest in src/quests/quests.ts needs one: tests/quests.test.ts checks that.
-- Going back: nothing to undo here. An unused row changes nothing.
INSERT INTO public.builtin_games (id) VALUES ('dungeon-raid') ON CONFLICT (id) DO NOTHING;

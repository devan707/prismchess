-- Players can ask for a board, chess set or other look. These join the piece
-- requests, so staff read and answer both in one list. They have no piece.
--
-- Nothing else changes: the same rules decide who can write and read them, and
-- the version of the game before this one keeps working.
--
-- Undo, only if it is ever needed (it removes the skin requests):
--   DELETE FROM public.piece_ability_requests WHERE piece_id IS NULL;
--   ALTER TABLE public.piece_ability_requests ALTER COLUMN piece_id SET NOT NULL;

ALTER TABLE public.piece_ability_requests ALTER COLUMN piece_id DROP NOT NULL;

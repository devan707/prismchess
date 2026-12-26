-- Staff can mark a player's request as answered, so one that was dealt with
-- somewhere else, such as in a message, stops waiting on the list.
--
-- It only allows one more word in the status column. No row changes, nobody is
-- told, and the version of the game before this one keeps working.
--
-- Undo, only if it is ever needed:
--   UPDATE public.piece_ability_requests SET status = 'pending' WHERE status = 'answered';
--   then put the check back without 'answered'.

ALTER TABLE public.piece_ability_requests DROP CONSTRAINT IF EXISTS piece_ability_requests_status_check;
ALTER TABLE public.piece_ability_requests ADD CONSTRAINT piece_ability_requests_status_check
  CHECK (status IN ('pending', 'answered', 'approved', 'declined'));

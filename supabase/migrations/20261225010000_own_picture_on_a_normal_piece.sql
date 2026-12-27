-- A player's own picture on a piece of one game, such as the knights of a game made
-- from standard chess. Same check and approval as every other picture.
--
-- 'look': target_id is the owner's id, because the picture belongs to a design and
-- not to a saved piece.
ALTER TABLE public.art_uploads DROP CONSTRAINT IF EXISTS art_uploads_kind_check;
ALTER TABLE public.art_uploads ADD CONSTRAINT art_uploads_kind_check
  CHECK (kind IN ('piece','cover','avatar','board','look'));

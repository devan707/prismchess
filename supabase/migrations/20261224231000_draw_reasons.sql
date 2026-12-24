-- Two new ways for an online game to end in a draw: the same position for the
-- third time, and only the two kings left. Safe to run before the new version
-- is published, because today's version never writes them.
ALTER TABLE public.matches DROP CONSTRAINT IF EXISTS matches_result_reason_check;
ALTER TABLE public.matches ADD CONSTRAINT matches_result_reason_check CHECK (
  result_reason IN ('checkmate','resign','timeout','draw_agreed','royal_loss','stalemate','aborted','repetition','bare_kings')
);

-- Games can now be won in more ways than checkmate: by getting somewhere first, by giving enough
-- checks, by taking everything, by losing everything, or because the other side can't move.
-- Safe to run before the new version is published, because today's version never writes any of these.
ALTER TABLE public.matches DROP CONSTRAINT IF EXISTS matches_result_reason_check;
ALTER TABLE public.matches ADD CONSTRAINT matches_result_reason_check CHECK (
  result_reason IN ('checkmate','resign','timeout','draw_agreed','royal_loss','stalemate','aborted','repetition','bare_kings',
    'insufficient_material','fifty_moves','timeout_draw','goal','checks','no_pieces','lost_all','stuck')
);

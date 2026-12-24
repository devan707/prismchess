-- Normal chess, finished: games with bonus seconds ("10min+5s"), and three more
-- ways for a game to end in a draw. Safe to run before the new version is
-- published, because today's version never writes any of these.
ALTER TABLE public.matches DROP CONSTRAINT IF EXISTS matches_time_control_check;
ALTER TABLE public.matches ADD CONSTRAINT matches_time_control_check CHECK (
  time_control = '3day' OR time_control ~ '^[0-9]{1,3}min([+][0-9]{1,2}s)?$'
);
ALTER TABLE public.matches DROP CONSTRAINT IF EXISTS matches_result_reason_check;
ALTER TABLE public.matches ADD CONSTRAINT matches_result_reason_check CHECK (
  result_reason IN ('checkmate','resign','timeout','draw_agreed','royal_loss','stalemate','aborted','repetition','bare_kings',
    'insufficient_material','fifty_moves','timeout_draw')
);

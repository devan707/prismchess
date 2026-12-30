-- What players asked for that the game can't do yet: a private list of what to build. The Blacksmith
-- tells the player it's on the list, and writes again when it's built or when it doesn't fit.
ALTER TABLE public.piece_ability_requests
  ADD COLUMN IF NOT EXISTS list_state text CHECK (list_state IN ('asked', 'building', 'live', 'no_fit')),
  ADD COLUMN IF NOT EXISTS list_note text,
  ADD COLUMN IF NOT EXISTS list_told_at timestamptz;
CREATE INDEX IF NOT EXISTS piece_ability_requests_list_idx ON public.piece_ability_requests (list_state) WHERE list_state IS NOT NULL;

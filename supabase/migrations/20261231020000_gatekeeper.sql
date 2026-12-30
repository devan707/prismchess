-- The Gatekeeper checks what gets shared. A piece or game with a fault that can be shown (a copy of a
-- normal chess piece, a game that can't be played) is hidden until its maker fixes it. Players can't
-- read this table: the server tells a maker what's held and why.
CREATE TABLE IF NOT EXISTS public.gate_holds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('piece', 'game')),
  target_id uuid NOT NULL,
  maker_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Which fault, what's wrong, and what to change.
  code text NOT NULL,
  says text NOT NULL DEFAULT '',
  fix text NOT NULL DEFAULT '',
  -- held: hidden until it's fixed. fixed: it was. put_back: the staff overruled it, for good.
  -- note: a private word to the maker, or a game it played and had nothing to say about. Nothing hidden.
  status text NOT NULL CHECK (status IN ('held', 'fixed', 'put_back', 'note')),
  held_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  settled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
-- One hold at a time on a thing.
CREATE UNIQUE INDEX IF NOT EXISTS gate_holds_one_held ON public.gate_holds (kind, target_id) WHERE status = 'held';
CREATE INDEX IF NOT EXISTS gate_holds_target_idx ON public.gate_holds (kind, target_id);
CREATE INDEX IF NOT EXISTS gate_holds_status_idx ON public.gate_holds (status, held_at DESC);
ALTER TABLE public.gate_holds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gate_holds FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.gate_holds TO service_role;

-- Support messages go to the Blacksmith now, with the requests. What the Gatekeeper wrote before
-- anybody saw it is thrown away, so nothing goes out under the wrong name.
UPDATE public.npc_replies SET status = 'dropped', why = 'The Gatekeeper checks what gets shared now. The Blacksmith answers support.'
  WHERE npc_id = '24d0a648-92cf-473f-96c8-36ee5b5b3d95' AND status IN ('waiting', 'ready');

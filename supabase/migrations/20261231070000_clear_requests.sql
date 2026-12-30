-- The Blacksmith asks when a request isn't clear: one short question at a time with answers to tap, two
-- at most. What the player says goes back through the Wizard, and only then on the list of what to build.
ALTER TABLE public.piece_ability_requests
  -- What was asked and what they said, oldest first: [{"q": ..., "a": ...}].
  ADD COLUMN IF NOT EXISTS talk jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(talk) = 'array'),
  -- A question is out since then. Empty when there's none.
  ADD COLUMN IF NOT EXISTS asked_at timestamptz,
  -- When they last answered one.
  ADD COLUMN IF NOT EXISTS heard_at timestamptz,
  -- On the list, though nobody knows for sure what they meant.
  ADD COLUMN IF NOT EXISTS list_unclear boolean NOT NULL DEFAULT false;

ALTER TABLE public.npc_replies
  -- One request can have a question and then an answer, each in its own round.
  ADD COLUMN IF NOT EXISTS round int NOT NULL DEFAULT 0,
  -- For a question: the answers to tap, and what the player picked or wrote.
  ADD COLUMN IF NOT EXISTS options jsonb CHECK (options IS NULL OR jsonb_typeof(options) = 'array'),
  ADD COLUMN IF NOT EXISTS picked text;
ALTER TABLE public.npc_replies DROP CONSTRAINT IF EXISTS npc_replies_kind_target_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS npc_replies_once_a_round ON public.npc_replies (kind, target_id, round);

-- A player sends the wish. What the staff and the NPCs keep about it isn't theirs to fill in.
CREATE OR REPLACE FUNCTION public.start_request()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.talk := '[]'::jsonb; NEW.asked_at := NULL; NEW.heard_at := NULL;
    NEW.list_state := NULL; NEW.list_note := NULL; NEW.list_told_at := NULL; NEW.list_unclear := false;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.start_request() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS start_request ON public.piece_ability_requests;
CREATE TRIGGER start_request BEFORE INSERT ON public.piece_ability_requests FOR EACH ROW EXECUTE FUNCTION public.start_request();

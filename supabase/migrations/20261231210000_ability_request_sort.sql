-- Same new ability, asked by more than one player: one item on the build list.
-- The others point at that item. Players still hear back. This file must go on
-- before the code that reads list_same_as or close_started is published.
-- close_started marks the reply whose own closing post began. It does not
-- replace facts, which a retry reuses.
ALTER TABLE public.piece_ability_requests
  ADD COLUMN IF NOT EXISTS list_same_as uuid REFERENCES public.piece_ability_requests(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS piece_ability_requests_same_idx ON public.piece_ability_requests (list_same_as) WHERE list_same_as IS NOT NULL;

ALTER TABLE public.npc_replies
  ADD COLUMN IF NOT EXISTS close_started boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.start_request()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.talk := '[]'::jsonb; NEW.asked_at := NULL; NEW.heard_at := NULL;
    NEW.list_state := NULL; NEW.list_note := NULL; NEW.list_told_at := NULL; NEW.list_unclear := false;
    NEW.list_same_as := NULL;
    NEW.status := 'pending'; NEW.admin_note := NULL; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL;
  END IF;
  RETURN NEW;
END $$;

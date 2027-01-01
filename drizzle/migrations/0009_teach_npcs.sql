-- The owner teaches the NPCs: how each one talks, and rules it keeps. Only the server reads and writes
-- these, for admins. Without a row in npc_voices an NPC talks the way src/lib/npc-voices.ts says.
-- Safe to run twice.

CREATE TABLE IF NOT EXISTS public.npc_voices (
  npc_key text PRIMARY KEY CHECK (npc_key IN ('blacksmith', 'jester', 'gatekeeper')),
  how text NOT NULL CHECK (char_length(how) BETWEEN 1 AND 800),
  likes text NOT NULL DEFAULT '' CHECK (char_length(likes) <= 500),
  cold text NOT NULL DEFAULT '' CHECK (char_length(cold) <= 500),
  -- One in each line.
  lines text NOT NULL DEFAULT '' CHECK (char_length(lines) <= 2000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.npc_voices FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.npc_voices TO service_role;
ALTER TABLE public.npc_voices ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.npc_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  npc_key text NOT NULL CHECK (npc_key IN ('blacksmith', 'jester', 'gatekeeper')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 300),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (npc_key, body)
);
REVOKE ALL ON public.npc_rules FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.npc_rules TO service_role;
ALTER TABLE public.npc_rules ENABLE ROW LEVEL SECURITY;

-- At most 20 of them count at a time, also when two are added at once.
CREATE OR REPLACE FUNCTION public.npc_rules_most()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF NEW.active AND (TG_OP = 'INSERT' OR NOT OLD.active) THEN
    PERFORM pg_advisory_xact_lock(hashtext('npc_rules:' || NEW.npc_key));
    IF (SELECT count(*) FROM public.npc_rules WHERE npc_key = NEW.npc_key AND active AND id <> NEW.id) >= 20 THEN
      RAISE EXCEPTION 'npc_rules_full' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.npc_rules_most() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS npc_rules_most ON public.npc_rules;
CREATE TRIGGER npc_rules_most BEFORE INSERT OR UPDATE ON public.npc_rules
  FOR EACH ROW EXECUTE FUNCTION public.npc_rules_most();

-- What the owner said was off with a line, and the facts it was written from, so trying again uses the same ones.
ALTER TABLE public.npc_replies ADD COLUMN IF NOT EXISTS note text CHECK (char_length(note) <= 1000);
ALTER TABLE public.npc_replies ADD COLUMN IF NOT EXISTS facts text;

-- The Jester's first rule, from the owner.
INSERT INTO public.npc_rules (npc_key, body)
  VALUES ('jester', 'The joke has to make sense and be true of what happened. If a second sentence isn''t funny or true, leave it out.')
  ON CONFLICT (npc_key, body) DO NOTHING;

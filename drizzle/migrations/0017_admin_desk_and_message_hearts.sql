-- A heart on a private message. Only the one who got it can give it: the existing update policy says so.
ALTER TABLE public.dm_messages ADD COLUMN hearted_at timestamptz;
GRANT UPDATE (hearted_at) ON public.dm_messages TO authenticated;

-- While the owner is away, drafts that waited a while go out by themselves until this time.
ALTER TABLE public.npcs ADD COLUMN alone_until timestamptz;

-- What a request or a support message comes down to, for the staff only, and whether it's approved to be built.
CREATE TABLE public.desk_notes (
  kind text NOT NULL,
  target_id uuid NOT NULL,
  wants text,
  fit text,
  size text,
  advice text,
  build_state text,
  owner_note text,
  tries integer NOT NULL DEFAULT 0,
  approved_at timestamptz,
  built_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, target_id),
  CONSTRAINT desk_notes_kind CHECK (kind IN ('request', 'support')),
  CONSTRAINT desk_notes_build_state CHECK (build_state IS NULL OR build_state IN ('approved', 'built'))
);
ALTER TABLE public.desk_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.desk_notes FROM anon, authenticated;
GRANT ALL ON public.desk_notes TO service_role;
COMMENT ON TABLE public.desk_notes IS 'Staff only. Read and written by the server after it checked that the caller is an admin. No policies on purpose.';
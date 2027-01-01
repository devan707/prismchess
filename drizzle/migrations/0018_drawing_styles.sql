CREATE TABLE public.drawing_styles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 30),
  sample text NOT NULL CHECK (length(sample) <= 4000000),
  thumb text NOT NULL CHECK (length(thumb) <= 60000),
  look jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX drawing_styles_user_idx ON public.drawing_styles (user_id, created_at DESC);
REVOKE ALL ON public.drawing_styles FROM anon, authenticated;
GRANT ALL ON public.drawing_styles TO service_role;
ALTER TABLE public.drawing_styles ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.drawing_styles IS 'The styles a player saved for the Wizard. Read and written by the server for the signed-in player only, after it checked that the Wizard drew the sample. No policies on purpose.';
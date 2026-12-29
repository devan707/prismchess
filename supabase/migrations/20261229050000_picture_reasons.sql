-- The automatic picture check writes down what it answered and why. Run this before the code.
ALTER TABLE public.art_uploads
  ADD COLUMN IF NOT EXISTS verdict text CHECK (verdict IN ('fine','no','unsure','failed')),
  -- One of the kinds in src/lib/picture-verdict.ts, such as 'blood'.
  ADD COLUMN IF NOT EXISTS verdict_kind text,
  -- The check's own words. For the staff page only.
  ADD COLUMN IF NOT EXISTS verdict_reason text,
  -- A known character or logo it thinks it recognizes. A guess: it never holds a picture.
  ADD COLUMN IF NOT EXISTS looks_like text,
  ADD COLUMN IF NOT EXISTS failed_checks smallint NOT NULL DEFAULT 0,
  -- When the check should run again after it failed. Empty: nothing more to do.
  ADD COLUMN IF NOT EXISTS next_check_at timestamptz,
  -- The player asked for a person to look at a picture the check turned down.
  ADD COLUMN IF NOT EXISTS second_look_at timestamptz;

CREATE INDEX IF NOT EXISTS art_uploads_next_check_idx ON public.art_uploads (next_check_at) WHERE next_check_at IS NOT NULL;

-- Owners could read their whole line. They still see where a picture stands, but the check's own
-- words and its guess about a known character are for staff. The game's server reads those itself.
REVOKE SELECT ON public.art_uploads FROM anon, authenticated;
GRANT SELECT (id, owner_id, kind, target_id, path, status, bytes, created_at, reviewed_by, reviewed_at)
  ON public.art_uploads TO authenticated;

-- Turning pictures down automatically is OFF. It's on once use_limits has this line, and the number
-- is the most it may turn down in a day (the rest wait for a person):
--   INSERT INTO public.use_limits (what, seconds, most) VALUES ('pictures_turned_down', 86400, 20);
-- Off again:
--   DELETE FROM public.use_limits WHERE what = 'pictures_turned_down';

-- New prices, and a free chest of 50 a day. The numbers are the same as in src/lib/shards.ts. A test keeps them alike.
-- Can run before the code that uses it, and twice.

-- ── An ask of the Wizard ─────────────────────────────────────────────────
-- An ask can take more than a drawing now, so it's told apart by this and not by what it took.
ALTER TABLE public.paid_drawings ADD COLUMN IF NOT EXISTS is_ask boolean NOT NULL DEFAULT false;

-- Pays for an ask. For a game it's not known yet how many new pieces he'll make, at `_each` shards. So it takes enough
-- for as many as they can pay for, `_most` at most, and says how many that is ('room'). What he doesn't use goes back
-- with settle_ask_shards once he has answered.
CREATE OR REPLACE FUNCTION public.pay_ask_shards(_user uuid, _id uuid, _shards integer, _each integer DEFAULT 0, _most integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  chest jsonb;
  filled integer := 0;
  room integer := 0;
BEGIN
  IF _each < 0 OR _most < 0 THEN RAISE EXCEPTION 'nothing to spend'; END IF;
  IF _each > 0 AND _most > 0 THEN
    -- Nobody else can take from their chest until this is done.
    chest := public.open_chest(_user);
    filled := (chest->>'filled')::integer;
    room := LEAST(_most, GREATEST((chest->>'daily')::integer + (chest->>'extra')::integer - _shards, 0) / _each);
  END IF;
  chest := public.pay_drawing_shards(_user, _id, _shards + room * _each);
  UPDATE public.paid_drawings SET is_ask = true WHERE id = _id AND user_id = _user;
  RETURN chest || jsonb_build_object('room', room, 'filled', GREATEST(filled, (chest->>'filled')::integer));
END $$;

-- He has answered, and this is what it costs. The rest goes back. A second time gives nothing more.
CREATE OR REPLACE FUNCTION public.settle_ask_shards(_user uuid, _id uuid, _price integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE has integer;
BEGIN
  IF _price IS NULL OR _price <= 0 THEN RAISE EXCEPTION 'nothing to keep'; END IF;
  SELECT daily + extra INTO has FROM public.paid_drawings WHERE id = _id AND user_id = _user AND is_ask FOR UPDATE;
  IF NOT FOUND OR has <= _price THEN RETURN public.open_chest(_user) || '{"back": 0}'; END IF;
  RETURN public.return_drawing_shards(_user, _id, has - _price);
END $$;

-- The same as in 20261230040000_free_redraw.sql, but it goes by the mark. Asks from before took 4 at most and have none,
-- and a visitor's took nothing of theirs.
CREATE OR REPLACE FUNCTION public.take_free_fix(_user uuid, _id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.paid_drawings SET fixes = fixes + 1, user_id = _user
    WHERE id = _id AND (user_id = _user OR user_id IS NULL) AND fixes < 2 AND created_at > now() - interval '1 day'
      AND NOT redraw AND (is_ask OR daily + extra <= 4);
  RETURN FOUND;
END $$;

-- ── The free chest ───────────────────────────────────────────────────────
-- 50 a day. The ones that came with a gift hold as much as before.
ALTER TABLE public.chests DROP CONSTRAINT IF EXISTS chests_size_check;
ALTER TABLE public.chests ADD CONSTRAINT chests_size_check CHECK (size >= 50);
ALTER TABLE public.chests ALTER COLUMN size SET DEFAULT 50, ALTER COLUMN daily SET DEFAULT 50;
-- Only what fills up every day gets less. Bonus shards stay as they are.
UPDATE public.chests SET size = 50, daily = LEAST(daily, 50), owed = LEAST(owed, 50) WHERE size = 100;

CREATE OR REPLACE FUNCTION public.chest_size(_cents bigint)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN _cents >= 5000 THEN 500 WHEN _cents >= 2500 THEN 250 WHEN _cents >= 1500 THEN 150 ELSE 50 END
$$;

-- When the community chest is low, everybody still gets the same: up to a free chest full. Only that number changes in
-- the two functions, so that what later files changed in them stays.
DO $$
DECLARE f text;
BEGIN
  f := pg_get_functiondef('public.open_chest(uuid)'::regprocedure);
  IF position('GREATEST(50 - c.daily, 0)' IN f) = 0 THEN
    IF position('GREATEST(100 - c.daily, 0)' IN f) = 0 THEN RAISE EXCEPTION 'open_chest is not the one this was written for'; END IF;
    EXECUTE replace(f, 'GREATEST(100 - c.daily, 0)', 'GREATEST(50 - c.daily, 0)');
  END IF;
  f := pg_get_functiondef('public.part_when_low()'::regprocedure);
  IF position('LEAST(50, GREATEST(shards /' IN f) = 0 THEN
    IF position('LEAST(100, GREATEST(shards /' IN f) = 0 THEN RAISE EXCEPTION 'part_when_low is not the one this was written for'; END IF;
    EXECUTE replace(f, 'LEAST(100, GREATEST(shards /', 'LEAST(50, GREATEST(shards /');
  END IF;
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['pay_ask_shards(uuid, uuid, integer, integer, integer)', 'settle_ask_shards(uuid, uuid, integer)', 'take_free_fix(uuid, uuid)', 'chest_size(bigint)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

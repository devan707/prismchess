-- One free redraw for each picture that's paid for, when the Wizard got it wrong. The numbers are the
-- same as REDRAWS in src/lib/shards.ts. A test keeps them alike.
-- Only adds things, so it can run before the code that uses it.

-- A drawing that arrived whole may be drawn once more. An ask of the Wizard never gets this.
ALTER TABLE public.paid_drawings ADD COLUMN IF NOT EXISTS redraw boolean NOT NULL DEFAULT false;
ALTER TABLE public.paid_drawings ADD COLUMN IF NOT EXISTS redrawn_at timestamptz;

CREATE OR REPLACE FUNCTION public.offer_redraw(_user uuid, _id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.paid_drawings SET redraw = true WHERE id = _id AND user_id = _user;
  RETURN FOUND;
END $$;

-- 'ok', 'used' when this one had its free try or never had one, 'day' after three in 24 hours.
CREATE OR REPLACE FUNCTION public.take_free_redraw(_user uuid, _id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  -- One at a time for each player, so that two at once can't both be the third.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('redraw:' || _user));
  IF NOT EXISTS (SELECT 1 FROM public.paid_drawings WHERE id = _id AND user_id = _user AND redraw AND redrawn_at IS NULL AND created_at > now() - interval '1 day') THEN RETURN 'used'; END IF;
  IF (SELECT count(*) >= 3 FROM public.paid_drawings WHERE user_id = _user AND redrawn_at > now() - interval '1 day') THEN RETURN 'day'; END IF;
  -- They saw the picture, so what they paid can't go back any more.
  UPDATE public.paid_drawings SET redrawn_at = now(), daily = 0, extra = 0 WHERE id = _id;
  RETURN 'ok';
END $$;

-- Nothing came of it, so it doesn't count.
CREATE OR REPLACE FUNCTION public.return_free_redraw(_user uuid, _id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  UPDATE public.paid_drawings SET redrawn_at = NULL WHERE id = _id AND user_id = _user AND redraw
$$;

-- The same as in 20261228220000_shards.sql, but one that was drawn again stays for a day after that, so it's counted.
CREATE OR REPLACE FUNCTION public.pay_drawing_shards(_user uuid, _id uuid, _shards integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE chest jsonb;
BEGIN
  DELETE FROM public.paid_drawings WHERE user_id = _user AND GREATEST(created_at, redrawn_at) < now() - interval '1 day';
  chest := public.spend_shards(_user, _shards);
  IF jsonb_typeof(chest->'paid') = 'object' THEN
    INSERT INTO public.paid_drawings (id, user_id, daily, extra)
      VALUES (_id, _user, (chest->'paid'->>'daily')::integer, (chest->'paid'->>'extra')::integer);
  END IF;
  RETURN chest;
END $$;

-- The same as in 20261228220000_shards.sql, but nothing comes back for one that was drawn again. It has to
-- stay, or the day's count would forget it.
CREATE OR REPLACE FUNCTION public.return_drawing_shards(_user uuid, _id uuid, _shards integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  d public.paid_drawings;
  e integer;
  n integer;
BEGIN
  SELECT * INTO d FROM public.paid_drawings WHERE id = _id AND user_id = _user FOR UPDATE;
  IF NOT FOUND OR d.redrawn_at IS NOT NULL THEN RETURN public.open_chest(_user) || '{"back": 0}'; END IF;
  n := LEAST(COALESCE(_shards, d.daily + d.extra), d.daily + d.extra);
  IF n < 0 THEN RAISE EXCEPTION 'nothing to give back'; END IF;
  -- The ones that stay go back first.
  e := LEAST(n, d.extra);
  IF n = d.daily + d.extra THEN DELETE FROM public.paid_drawings WHERE id = _id;
  ELSE UPDATE public.paid_drawings SET extra = extra - e, daily = daily - (n - e) WHERE id = _id; END IF;
  RETURN public.return_shards(_user, n - e, e) || jsonb_build_object('back', n);
END $$;

-- The same as in 20261229200000_gifts_and_fixes.sql, but only for an ask. With the number of a drawing, two
-- free tries and "still wrong" gave back what the drawing took.
CREATE OR REPLACE FUNCTION public.take_free_fix(_user uuid, _id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.paid_drawings SET fixes = fixes + 1, user_id = _user
    WHERE id = _id AND (user_id = _user OR user_id IS NULL) AND fixes < 2 AND created_at > now() - interval '1 day'
      AND NOT redraw AND daily + extra <= 4;
  RETURN FOUND;
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['offer_redraw(uuid, uuid)', 'take_free_redraw(uuid, uuid)', 'return_free_redraw(uuid, uuid)', 'pay_drawing_shards(uuid, uuid, integer)', 'return_drawing_shards(uuid, uuid, integer)', 'take_free_fix(uuid, uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

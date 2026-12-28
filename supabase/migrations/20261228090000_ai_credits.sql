-- Free AI credits for the piece maker: each account starts with 10, and a new picture takes 1.
-- Asking the Wizard is free. Only the server reads or changes them.
CREATE TABLE IF NOT EXISTS public.ai_credits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  credits integer NOT NULL DEFAULT 10 CHECK (credits >= 0),
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_credits FROM anon, authenticated;
GRANT ALL ON public.ai_credits TO service_role;

-- How many an account has. The first look gives it its free ones.
CREATE OR REPLACE FUNCTION public.my_ai_credits(_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.ai_credits (user_id) VALUES (_user) ON CONFLICT (user_id) DO NOTHING;
  SELECT credits INTO n FROM public.ai_credits WHERE user_id = _user;
  RETURN n;
END $$;

-- Takes one before the picture is made, so two taps at once can't share it. Gives back what is
-- left, or -1 when there was none.
CREATE OR REPLACE FUNCTION public.take_ai_credit(_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.ai_credits (user_id) VALUES (_user) ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.ai_credits SET credits = credits - 1, used = used + 1 WHERE user_id = _user AND credits > 0 RETURNING credits INTO n;
  RETURN COALESCE(n, -1);
END $$;

-- No picture came, so the credit goes back.
CREATE OR REPLACE FUNCTION public.return_ai_credit(_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
  UPDATE public.ai_credits SET credits = credits + 1, used = used - 1 WHERE user_id = _user AND used > 0 RETURNING credits INTO n;
  RETURN COALESCE(n, 0);
END $$;

REVOKE ALL ON FUNCTION public.my_ai_credits(uuid), public.take_ai_credit(uuid), public.return_ai_credit(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_ai_credits(uuid), public.take_ai_credit(uuid), public.return_ai_credit(uuid) TO service_role;

-- What every player together asks of the AI in the piece maker, a day at a time, so it can't run up
-- a bill. Its own table, because the one for form limits forgets what is older than two days.
CREATE TABLE IF NOT EXISTS public.ai_use (
  what text NOT NULL,
  day date NOT NULL,
  uses integer NOT NULL DEFAULT 0 CHECK (uses >= 0),
  PRIMARY KEY (what, day)
);
ALTER TABLE public.ai_use ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_use FROM anon, authenticated;
GRANT ALL ON public.ai_use TO service_role;

-- Counts one use, or says which limit is reached: 'day', or 'month' for the last 30 days.
-- An ask that was turned away isn't counted.
CREATE OR REPLACE FUNCTION public.take_ai_use(_what text, _day_max integer, _month_max integer DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'utc')::date;
  in_day integer;
  in_month integer;
BEGIN
  -- One at a time, so two asks at once can't both take the last one.
  PERFORM pg_advisory_xact_lock(hashtext('ai_use:' || _what));
  SELECT COALESCE(sum(uses), 0), COALESCE(sum(uses) FILTER (WHERE day = today), 0) INTO in_month, in_day
    FROM public.ai_use WHERE what = _what AND day > today - 30;
  IF _month_max IS NOT NULL AND in_month >= _month_max THEN RETURN 'month'; END IF;
  IF in_day >= _day_max THEN RETURN 'day'; END IF;
  INSERT INTO public.ai_use AS u (what, day, uses) VALUES (_what, today, 1)
    ON CONFLICT (what, day) DO UPDATE SET uses = u.uses + 1;
  RETURN 'ok';
END $$;

REVOKE ALL ON FUNCTION public.take_ai_use(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_ai_use(text, integer, integer) TO service_role;

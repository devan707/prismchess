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

CREATE TABLE public.my_opponents (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (length(game) BETWEEN 1 AND 200),
  training jsonb NOT NULL CHECK (jsonb_typeof(training) = 'object' AND octet_length(training::text) <= 200000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, game)
);
REVOKE ALL ON public.my_opponents FROM anon, authenticated;
GRANT ALL ON public.my_opponents TO service_role;
ALTER TABLE public.my_opponents ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.my_opponents IS 'What the computer learned for one player about one game. Read and written by the server for the signed-in player only. No policies on purpose.';

CREATE TABLE public.paid_training (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily integer NOT NULL CHECK (daily >= 0),
  extra integer NOT NULL CHECK (extra >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.paid_training FROM anon, authenticated;
GRANT ALL ON public.paid_training TO service_role;
ALTER TABLE public.paid_training ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.paid_training IS 'A training that is paid for and not finished. One for each player. Only the server uses it. No policies on purpose.';

CREATE FUNCTION public.pay_training(_user uuid, _shards integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE chest jsonb;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('training:' || _user::text, 0));
  IF EXISTS (SELECT 1 FROM public.paid_training WHERE user_id = _user) THEN
    RETURN public.open_chest(_user) || '{"may": true}';
  END IF;
  chest := public.spend_shards(_user, _shards);
  IF jsonb_typeof(chest->'paid') IS DISTINCT FROM 'object' THEN RETURN chest || '{"may": false}'; END IF;
  INSERT INTO public.paid_training (user_id, daily, extra)
    VALUES (_user, (chest->'paid'->>'daily')::integer, (chest->'paid'->>'extra')::integer);
  RETURN chest || '{"may": true}';
END $$;

CREATE FUNCTION public.end_training(_user uuid, _back boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE p public.paid_training;
BEGIN
  DELETE FROM public.paid_training WHERE user_id = _user RETURNING * INTO p;
  IF p.user_id IS NULL OR NOT _back THEN RETURN public.open_chest(_user) || '{"back": 0}'; END IF;
  RETURN public.return_shards(_user, p.daily, p.extra) || jsonb_build_object('back', p.daily + p.extra);
END $$;

REVOKE ALL ON FUNCTION public.pay_training(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.end_training(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pay_training(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.end_training(uuid, boolean) TO service_role;
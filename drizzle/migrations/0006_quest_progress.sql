-- A quest in progress and a player's records follow the account to every device.
CREATE TABLE IF NOT EXISTS public.quest_saves (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest text NOT NULL,
  save jsonb NOT NULL CHECK (jsonb_typeof(save) = 'object' AND length(save::text) < 60000),
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, quest)
);
CREATE TABLE IF NOT EXISTS public.quest_records (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest text NOT NULL,
  level text NOT NULL,
  tries integer NOT NULL DEFAULT 0,
  wins integer NOT NULL DEFAULT 0,
  turns integer,
  ms integer,
  PRIMARY KEY (user_id, quest, level)
);
REVOKE ALL ON public.quest_saves, public.quest_records FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.quest_saves, public.quest_records TO authenticated;
GRANT ALL ON public.quest_saves, public.quest_records TO service_role;
ALTER TABLE public.quest_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quest_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own quest saves" ON public.quest_saves;
CREATE POLICY "Own quest saves" ON public.quest_saves FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id AND (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);
DROP POLICY IF EXISTS "Own quest records" ON public.quest_records;
CREATE POLICY "Own quest records" ON public.quest_records FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id AND (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);

-- Both ways in are for the caller only, and only for a level that has a prize. Guests keep theirs on the device.
CREATE OR REPLACE FUNCTION public.keep_quest_save(_quest text, _save jsonb)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE me constant uuid := auth.uid(); done timestamptz;
BEGIN
  IF me IS NULL OR (auth.jwt() ->> 'is_anonymous')::boolean IS TRUE THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.badges WHERE id = _quest || '-easy') THEN RAISE EXCEPTION 'No such quest.' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO public.quest_saves AS s (user_id, quest, save, saved_at) VALUES (me, _quest, _save, clock_timestamp())
    ON CONFLICT (user_id, quest) DO UPDATE SET save = excluded.save, saved_at = excluded.saved_at
    RETURNING s.saved_at INTO done;
  RETURN done;
END $$;

CREATE OR REPLACE FUNCTION public.add_quest_record(_quest text, _level text, _tries integer, _wins integer, _turns integer, _ms integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE me constant uuid := auth.uid();
BEGIN
  IF me IS NULL OR (auth.jwt() ->> 'is_anonymous')::boolean IS TRUE THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.badges WHERE id = _quest || '-' || _level) THEN RAISE EXCEPTION 'No such level.' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(_tries, -1) NOT BETWEEN 0 AND 10000 OR coalesce(_wins, -1) NOT BETWEEN 0 AND 10000 OR _turns < 1 OR _ms < 1 THEN
    RAISE EXCEPTION 'That can''t be right.' USING ERRCODE = 'P0001';
  END IF;
  -- least() leaves out what isn't known yet.
  INSERT INTO public.quest_records AS r (user_id, quest, level, tries, wins, turns, ms) VALUES (me, _quest, _level, _tries, _wins, _turns, _ms)
    ON CONFLICT (user_id, quest, level) DO UPDATE SET tries = least(r.tries + excluded.tries, 1000000), wins = least(r.wins + excluded.wins, 1000000),
      turns = least(r.turns, excluded.turns), ms = least(r.ms, excluded.ms);
END $$;
REVOKE ALL ON FUNCTION public.keep_quest_save(text, jsonb), public.add_quest_record(text, text, integer, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.keep_quest_save(text, jsonb), public.add_quest_record(text, text, integer, integer, integer, integer) TO authenticated, service_role;

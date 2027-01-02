-- The best of each level of each quest: fewest turns, and least time. One quest, or all of them.
-- Who may be on it is decided in on_boards(), as for the other boards. Equals go by id, so it doesn't change between reads.
CREATE OR REPLACE FUNCTION public.quest_tops(_quest text DEFAULT NULL, _staff boolean DEFAULT false)
RETURNS TABLE(quest text, level text, way text, user_id uuid, score integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT DISTINCT ON (r.quest, r.level, v.way) r.quest, r.level, v.way, r.user_id, v.score
    FROM public.quest_records r CROSS JOIN LATERAL (VALUES ('turns'::text, r.sure_turns), ('time'::text, r.sure_ms)) AS v(way, score)
   WHERE v.score IS NOT NULL AND (_quest IS NULL OR r.quest = _quest) AND r.user_id IN (SELECT public.on_boards(_staff))
   ORDER BY r.quest, r.level, v.way, v.score, r.user_id
$$;

REVOKE ALL ON FUNCTION public.quest_tops(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.quest_tops(text, boolean) TO service_role;
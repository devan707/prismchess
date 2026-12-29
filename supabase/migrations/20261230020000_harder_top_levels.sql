-- Level 9 starts at 5,000 points and level 10 at 15,000, so the two highest take a long time to reach.
-- Nobody is near them yet, and a level is never taken away. The same numbers as LEVEL_POINTS in
-- src/lib/levels.ts. A test keeps them alike. Can run twice.
CREATE OR REPLACE FUNCTION public.level_for(_points integer)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT count(*)::integer FROM unnest(ARRAY[0, 10, 50, 150, 350, 700, 1300, 2200, 5000, 15000]) AS needed WHERE _points >= needed
$$;

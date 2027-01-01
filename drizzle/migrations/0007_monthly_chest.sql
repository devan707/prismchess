-- We fill the community chest once a month, on the 1st. In between, only players fill it. A player's own chest still
-- fills up every week from it, as before. The numbers are the same as in src/lib/shards.ts. A test keeps them alike.
-- Can run twice. Needs 20261231200000_weekly_chest.sql, and replaces its part_when_low and full_by, and
-- community_shards from 20261230030000_share_when_low.sql.

-- How much is in it. The first look in a new month fills it up. With more in it already, it stays as it is.
-- filled_for is the first day of the month it was last filled for.
CREATE OR REPLACE FUNCTION public.community_shards()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  first_day date := date_trunc('month', now() AT TIME ZONE 'America/Los_Angeles')::date;
  n integer;
BEGIN
  UPDATE public.community_chest SET shards = GREATEST(shards, 10000), filled_for = first_day
    WHERE filled_for IS NULL OR filled_for < first_day;
  SELECT shards INTO n FROM public.community_chest;
  RETURN n;
END $$;

-- When we fill it next.
CREATE OR REPLACE FUNCTION public.next_fill()
RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT (date_trunc('month', now() AT TIME ZONE 'America/Los_Angeles') + interval '1 month') AT TIME ZONE 'America/Los_Angeles'
$$;
COMMENT ON FUNCTION public.next_monday() IS 'DEPRECATED: replaced by next_fill()';

-- When the community chest is low: what's left, split evenly between everybody whose chest is due before we fill it again
-- and who had no part yet.
CREATE OR REPLACE FUNCTION public.part_when_low()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT LEAST(100, GREATEST(shards / GREATEST((SELECT count(*) FROM public.chests WHERE fills_at < public.next_fill() AND NOT had_part), 1), 1))::integer
    FROM public.community_chest
$$;

-- By when it's full again, for the player: while the community chest is low that can take until we fill it, or sooner
-- when players give. Null when it's full.
CREATE OR REPLACE FUNCTION public.full_by(_user uuid)
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT CASE WHEN c.fills_at <= now() OR (k.low AND c.fills_at < public.next_fill()) THEN public.next_fill() ELSE c.fills_at END
    FROM public.chests c, public.community_chest k WHERE c.user_id = _user
$$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['community_shards()', 'next_fill()', 'part_when_low()', 'full_by(uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP; END $$;

-- The set and board a player picked for their own screen, e.g.
-- {"set": "prism", "board": null}. null means "use each game's own".
-- Read through get_my_profile(); other players can't see it, because
-- SELECT on profiles is granted column by column.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS look_prefs jsonb;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_look_prefs_small;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_look_prefs_small
  CHECK (look_prefs IS NULL OR (jsonb_typeof(look_prefs) = 'object' AND pg_column_size(look_prefs) < 400));

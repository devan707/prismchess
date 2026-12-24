-- When a player last answered whether they want news by email. Empty means they
-- were never asked, so the game asks once the next time they're signed in.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_choice_at timestamptz;

-- Players who already said yes aren't asked again.
UPDATE public.profiles SET email_choice_at = now()
WHERE (marketing_opt_in OR community_updates_opt_in) AND email_choice_at IS NULL;

-- Which emails a player gets about what happens in the game. Both can be
-- changed on the profile, and every email has a link that turns its own kind off.
ALTER TABLE public.profiles
  -- Answers to their own requests and support messages. The terms say we may send these.
  ADD COLUMN IF NOT EXISTS answer_email_opt_in boolean NOT NULL DEFAULT true,
  -- Messages from other players. Nobody has agreed to those yet, so it starts off.
  ADD COLUMN IF NOT EXISTS message_email_opt_in boolean NOT NULL DEFAULT false;

-- Invites open by their link through the server. Ran on the live game on 2026-12-24.
BEGIN;
DROP POLICY IF EXISTS "anon_can_preview_open_challenge" ON public.matches;
DROP POLICY IF EXISTS "View open link challenges" ON public.matches;
REVOKE ALL ON public.matches FROM anon;
COMMIT;

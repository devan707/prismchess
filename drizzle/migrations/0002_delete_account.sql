-- Players can delete their own account. Everything of theirs goes, except what other people still use:
-- finished games with another player, posts and comments, and the pieces and games they shared, unless
-- they want those gone too. All of that goes to one "Former player", so nothing says who it was.
DO $$
DECLARE former constant uuid := 'f0f0f0f0-0000-4000-8000-000000000001';
BEGIN
  -- No address, no password and no identity, so there's no way in.
  INSERT INTO auth.users (instance_id, id, aud, role, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    VALUES ('00000000-0000-0000-0000-000000000000', former, 'authenticated', 'authenticated', '{"former": true}', '{}', now(), now(), '', '', '', '')
    ON CONFLICT (id) DO NOTHING;
  DELETE FROM public.dm_threads WHERE former IN (user_a, user_b);
  INSERT INTO public.profiles (id, username, display_name) VALUES (former, 'former_player', 'Former player') ON CONFLICT (id) DO NOTHING;
  UPDATE public.profiles SET username = 'former_player', display_name = 'Former player', avatar = NULL, avatar_url = NULL, onboarded = true,
      show_stats = false, gameplay_notify_opt_in = false, answer_email_opt_in = false, message_email_opt_in = false, play_email_opt_in = false,
      marketing_opt_in = false, community_updates_opt_in = false WHERE id = former;
END $$;

CREATE OR REPLACE FUNCTION public.is_former(_id uuid)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT _id = 'f0f0f0f0-0000-4000-8000-000000000001'::uuid $$;

-- Nobody is there to answer.
CREATE OR REPLACE FUNCTION public.not_with_former()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF public.is_former(NEW.user_a) OR public.is_former(NEW.user_b) THEN
    RAISE EXCEPTION 'This player isn''t here anymore.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS not_with_former ON public.friendships;
CREATE TRIGGER not_with_former BEFORE INSERT ON public.friendships FOR EACH ROW EXECUTE FUNCTION public.not_with_former();
DROP TRIGGER IF EXISTS not_with_former ON public.dm_threads;
CREATE TRIGGER not_with_former BEFORE INSERT ON public.dm_threads FOR EACH ROW EXECUTE FUNCTION public.not_with_former();

-- Deletes the account for good, all of it or nothing. Answers with the picture files that nothing uses anymore.
-- The server gives up their running games and stops a weekly gift first.
CREATE OR REPLACE FUNCTION public.delete_account(_user uuid, _keep_shared boolean)
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  former constant uuid := 'f0f0f0f0-0000-4000-8000-000000000001';
  mail text;
  files text[];
BEGIN
  SELECT email INTO mail FROM auth.users WHERE id = _user FOR UPDATE;
  IF NOT FOUND THEN RETURN '{}'; END IF;
  IF public.is_former(_user) OR public.is_npc(_user) OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user AND role IN ('admin', 'moderator')) THEN
    RAISE EXCEPTION 'A staff account can''t be deleted here.' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.weekly_gifts WHERE user_id = _user AND live AND state <> 'ended') THEN
    RAISE EXCEPTION 'A weekly gift is still running.' USING ERRCODE = 'P0001';
  END IF;

  -- Online: a finished game stays with the other player, as long as there still is one.
  DELETE FROM public.matches m WHERE _user IN (m.host_id, m.guest_id)
    AND (m.status <> 'finished' OR NOT EXISTS (
      SELECT 1 FROM auth.users o WHERE o.id = CASE WHEN m.host_id = _user THEN m.guest_id ELSE m.host_id END
        AND o.id <> former AND o.is_anonymous IS NOT TRUE));
  UPDATE public.match_moves SET actor_id = former WHERE actor_id = _user;
  UPDATE public.match_events SET actor_id = former WHERE actor_id = _user;
  UPDATE public.matches SET host_id = former WHERE host_id = _user;
  UPDATE public.matches SET guest_id = former WHERE guest_id = _user;

  -- What they made. Private or hidden always goes.
  DELETE FROM public.published_games WHERE author_id = _user AND (is_hidden OR NOT _keep_shared);
  DELETE FROM public.custom_pieces WHERE author_id = _user AND (is_hidden OR visibility <> 'public' OR NOT _keep_shared);
  UPDATE public.published_games SET author_id = former, wish = NULL WHERE author_id = _user;
  UPDATE public.custom_pieces SET author_id = former, wish = NULL WHERE author_id = _user;

  -- What they said where others answered. Hidden posts go.
  DELETE FROM public.forum_topics WHERE author_id = _user AND is_hidden;
  DELETE FROM public.forum_replies WHERE author_id = _user AND is_hidden;
  DELETE FROM public.game_comments WHERE author_id = _user AND is_hidden;
  UPDATE public.forum_topics SET author_id = former WHERE author_id = _user;
  UPDATE public.forum_replies SET author_id = former WHERE author_id = _user;
  UPDATE public.game_comments SET author_id = former WHERE author_id = _user;

  -- A report that nobody has looked at yet still counts.
  UPDATE public.reports SET reporter_id = former WHERE reporter_id = _user AND status = 'open';
  UPDATE public.support_messages SET reply_email = NULL, status = 'closed' WHERE user_id = _user;
  UPDATE public.gifts SET show_name = false WHERE user_id = _user;
  DELETE FROM public.email_subscribers WHERE lower(email) = lower(mail);
  DELETE FROM public.rate_limits WHERE key LIKE '%' || _user::text || '%';
  UPDATE public.game_people SET who = md5(who || random()::text) WHERE who = _user::text;

  -- Pictures that something of someone else, or something that stays, still shows. Never a profile picture.
  UPDATE public.art_uploads a SET owner_id = former
    WHERE a.owner_id = _user AND a.kind <> 'avatar' AND a.status <> 'replaced' AND EXISTS (
      SELECT 1 FROM public.published_games x WHERE position(a.path IN to_jsonb(x)::text) > 0
      UNION ALL SELECT 1 FROM public.custom_pieces x WHERE position(a.path IN to_jsonb(x)::text) > 0
      UNION ALL SELECT 1 FROM public.forum_topics x WHERE position(a.path IN to_jsonb(x)::text) > 0
      UNION ALL SELECT 1 FROM public.matches x WHERE position(a.path IN to_jsonb(x)::text) > 0
      UNION ALL SELECT 1 FROM public.private_games x WHERE x.owner_id <> _user AND position(a.path IN to_jsonb(x)::text) > 0
      UNION ALL SELECT 1 FROM public.solo_games x WHERE x.user_id <> _user AND position(a.path IN to_jsonb(x)::text) > 0);
  SELECT coalesce(array_agg(path), '{}') INTO files FROM public.art_uploads WHERE owner_id = _user AND status <> 'replaced';

  -- Everything else is tied to the account and goes with it: profile, messages, friends, shards, badges, past games.
  DELETE FROM auth.users WHERE id = _user;
  RETURN files;
END $$;
REVOKE ALL ON FUNCTION public.delete_account(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_account(uuid, boolean) TO service_role;
REVOKE ALL ON FUNCTION public.not_with_former() FROM PUBLIC, anon, authenticated;

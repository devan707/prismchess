-- Someone playing by link without an account (a guest) is "authenticated" to the database too.
-- These rules say, table by table, what a guest reaches, and close the reads that let everyone see every row.

-- 1. Who liked what, how often they played and their rating are their own business. The totals are kept elsewhere.
DROP POLICY IF EXISTS "likes_read_authenticated" ON public.forum_likes;
CREATE POLICY "Own likes" ON public.forum_likes FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Game likes public read" ON public.game_likes;
CREATE POLICY "Own likes" ON public.game_likes FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Authenticated users can view piece likes" ON public.piece_likes;
CREATE POLICY "Own likes" ON public.piece_likes FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Authenticated users can read variant plays" ON public.variant_plays;
CREATE POLICY "Own plays" ON public.variant_plays FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Anyone signed in can view ratings" ON public.ratings;
CREATE POLICY "Own rating" ON public.ratings FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX IF NOT EXISTS game_likes_user_idx ON public.game_likes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS piece_likes_user_idx ON public.piece_likes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS variant_plays_user_idx ON public.variant_plays (user_id);

-- 2. Names, levels and badges: every player with an account, and for a guest only themselves and who they play.
CREATE OR REPLACE FUNCTION public.my_opponents()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT m.guest_id FROM public.matches m WHERE m.host_id = auth.uid() AND m.guest_id IS NOT NULL
  UNION
  SELECT m.host_id FROM public.matches m WHERE m.guest_id = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.my_opponents() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_opponents() TO authenticated, service_role;

DROP POLICY IF EXISTS "profiles_read_public_cols" ON public.profiles;
CREATE POLICY "Players see names" ON public.profiles FOR SELECT TO authenticated USING (
  (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE
  OR id = (SELECT auth.uid()) OR id IN (SELECT public.my_opponents()));
DROP POLICY IF EXISTS "Players see levels" ON public.player_levels;
CREATE POLICY "Players see levels" ON public.player_levels FOR SELECT TO authenticated USING (
  (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE
  OR user_id = (SELECT auth.uid()) OR user_id IN (SELECT public.my_opponents()));
DROP POLICY IF EXISTS "Players see badges" ON public.player_badges;
CREATE POLICY "Players see badges" ON public.player_badges FOR SELECT TO authenticated USING (
  (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE
  OR user_id = (SELECT auth.uid()) OR user_id IN (SELECT public.my_opponents()));

-- 3. The forum's own tables are for accounts. Everyone else reads it through public_forum_topics and public_forum_topic.
DROP POLICY IF EXISTS "topics_read_authenticated" ON public.forum_topics;
CREATE POLICY "Accounts read topics" ON public.forum_topics FOR SELECT TO authenticated USING (
  (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);
DROP POLICY IF EXISTS "replies_read_authenticated" ON public.forum_replies;
CREATE POLICY "Accounts read replies" ON public.forum_replies FOR SELECT TO authenticated USING (
  (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);

DO $$
DECLARE t text; c text;
BEGIN
  -- 4. Nothing here is for guests, neither to read nor to change.
  FOREACH t IN ARRAY ARRAY['admin_audit_log', 'announcement_reads', 'announcements', 'art_uploads', 'blocks',
    'builtin_likes', 'comment_likes', 'dm_messages', 'dm_threads', 'forum_likes', 'forum_reactions', 'forum_replies',
    'forum_topics', 'friendships', 'game_likes', 'game_ratings', 'piece_ability_requests', 'piece_likes',
    'private_games', 'push_subscriptions', 'ratings', 'reports', 'support_answers', 'support_messages',
    'topic_suggestions', 'user_roles'] LOOP
    EXECUTE format('CREATE POLICY "Accounts only" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated
      USING ((SELECT (auth.jwt() ->> ''is_anonymous'')::boolean) IS NOT TRUE)
      WITH CHECK ((SELECT (auth.jwt() ->> ''is_anonymous'')::boolean) IS NOT TRUE)', t);
  END LOOP;

  -- 5. A guest reads these as any visitor does, or as a player of the game, and changes nothing.
  FOREACH t IN ARRAY ARRAY['ai_playbook_stats', 'builtin_games', 'custom_pieces', 'game_comments', 'game_opponents',
    'published_games', 'match_moves', 'match_events', 'match_chat_messages'] LOOP
    EXECUTE format('CREATE POLICY "Guests add nothing" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated
      WITH CHECK ((SELECT (auth.jwt() ->> ''is_anonymous'')::boolean) IS NOT TRUE)', t);
    FOREACH c IN ARRAY ARRAY['UPDATE', 'DELETE'] LOOP
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s TO authenticated
        USING ((SELECT (auth.jwt() ->> ''is_anonymous'')::boolean) IS NOT TRUE)',
        CASE c WHEN 'UPDATE' THEN 'Guests change nothing' ELSE 'Guests delete nothing' END, t, c);
    END LOOP;
  END LOOP;

  -- 6. A guest keeps their own games and notices, whatever else these tables open up later.
  FOREACH t IN ARRAY ARRAY['solo_games', 'ai_training_games', 'variant_plays', 'notifications'] LOOP
    EXECUTE format('CREATE POLICY "Guests see only their own" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated
      USING ((SELECT (auth.jwt() ->> ''is_anonymous'')::boolean) IS NOT TRUE OR user_id = (SELECT auth.uid()))', t);
  END LOOP;
END $$;

-- The lobby is for accounts: a guest plays by link.
CREATE POLICY "Guests see only their own" ON public.matches AS RESTRICTIVE FOR SELECT TO authenticated USING (
  (SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE
  OR host_id = (SELECT auth.uid()) OR guest_id = (SELECT auth.uid()));

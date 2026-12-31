set check_function_bodies=off;
CREATE OR REPLACE FUNCTION public.check_forum_post()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN NEW.edited_at := NULL;
  ELSIF NEW.body IS DISTINCT FROM OLD.body THEN NEW.edited_at := now();
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'moderator'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'forum_topics' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now(); NEW.last_activity_at := now();
      NEW.is_pinned := false; NEW.is_featured := false; NEW.is_announcement := false;
      NEW.category := NULL; NEW.update_kind := NULL; NEW.pictures := '[]'::jsonb;
      NEW.like_count := 0; NEW.reply_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.last_activity_at := OLD.last_activity_at;
      NEW.is_pinned := OLD.is_pinned; NEW.is_featured := OLD.is_featured; NEW.is_announcement := OLD.is_announcement;
      NEW.category := OLD.category; NEW.update_kind := OLD.update_kind; NEW.pictures := OLD.pictures;
      NEW.like_count := OLD.like_count; NEW.reply_count := OLD.reply_count;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now(); NEW.like_count := 0;
    ELSE
      NEW.created_at := OLD.created_at; NEW.like_count := OLD.like_count; NEW.topic_id := OLD.topic_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.check_shared()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me uuid := auth.uid();
  it text := COALESCE(NEW.shared_game_id::text, NEW.shared_piece_id::text, NEW.shared_builtin_id);
  r record;
BEGIN
  IF num_nonnulls(NEW.shared_game_id, NEW.shared_piece_id, NEW.shared_builtin_id) > 1 THEN
    RAISE EXCEPTION 'Share one thing at a time.' USING ERRCODE = 'P0001';
  END IF;
  IF it IS NULL OR me IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.shared_game_id IS NOT DISTINCT FROM OLD.shared_game_id
     AND NEW.shared_piece_id IS NOT DISTINCT FROM OLD.shared_piece_id AND NEW.shared_builtin_id IS NOT DISTINCT FROM OLD.shared_builtin_id THEN
    RETURN NEW;
  END IF;
  -- Only what everyone can open. (A piece's own topic was made here before with the same rule in the code.)
  IF (NEW.shared_game_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.published_games WHERE id = NEW.shared_game_id AND NOT is_hidden))
     OR (NEW.shared_piece_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.custom_pieces WHERE id = NEW.shared_piece_id AND visibility = 'public' AND NOT is_hidden)) THEN
    RAISE EXCEPTION 'Only shared games and pieces can go in the forum.' USING ERRCODE = 'P0001';
  END IF;
  IF public.current_user_is_staff() THEN RETURN NEW; END IF;
  -- On its own line: a topic has no topic_id, and the database looks for it before it reads the first half.
  IF TG_TABLE_NAME = 'forum_replies' THEN
    IF EXISTS (
      SELECT 1 FROM public.forum_replies x WHERE x.topic_id = NEW.topic_id AND x.author_id = me
        AND COALESCE(x.shared_game_id::text, x.shared_piece_id::text, x.shared_builtin_id) = it) THEN
      RAISE EXCEPTION 'You already shared this in that topic.' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  -- The same thing over and over, in different topics.
  FOR r IN SELECT * FROM public.use_limits WHERE what = 'share the same thing' ORDER BY seconds LOOP
    IF NOT public.take_rate_limit(concat_ws(':', 'use', 'share', r.seconds, it, me), r.most, r.seconds) THEN
      RAISE EXCEPTION 'You''ve shared this one a lot already. Try again another day.' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.current_user_is_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'moderator'::app_role)
$function$
;
CREATE OR REPLACE FUNCTION public.current_user_suspended()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND suspended_until > now())
$function$
;
CREATE OR REPLACE FUNCTION public.forum_needs_setup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND onboarded) THEN
    RAISE EXCEPTION 'Finish setting up your account first. Then you can post.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guard_avatar_url()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.avatar_url IS NOT NULL
     AND NEW.avatar_url !~ ('^(https?://[^/]+)?/api/public/piece-img/' || NEW.id::text || '/avatar-[A-Za-z0-9._-]+(\?.*)?$') THEN
    IF TG_OP = 'UPDATE' AND NEW.avatar_url IS NOT DISTINCT FROM OLD.avatar_url THEN
      RETURN NEW;
    END IF;
    NEW.avatar_url := NULL;
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guard_game_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user <> 'authenticated'
     OR public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'moderator'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_hidden := false; NEW.is_featured := false;
    NEW.like_count := 0; NEW.comment_count := 0;
    NEW.cover_url := NULL;
  ELSE
    NEW.is_hidden := OLD.is_hidden; NEW.is_featured := OLD.is_featured;
    NEW.like_count := OLD.like_count; NEW.comment_count := OLD.comment_count;
    NEW.cover_url := OLD.cover_url;
    NEW.author_id := OLD.author_id;
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guard_piece_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user <> 'authenticated'
     OR public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'moderator'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_hidden := false; NEW.is_featured := false;
    NEW.like_count := 0; NEW.play_count := 0;
    NEW.image_path := NULL; NEW.image_url := NULL;
  ELSE
    NEW.is_hidden := OLD.is_hidden; NEW.is_featured := OLD.is_featured;
    NEW.like_count := OLD.like_count; NEW.play_count := OLD.play_count;
    NEW.image_path := OLD.image_path; NEW.image_url := OLD.image_url;
    NEW.author_id := OLD.author_id;
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.has_accepted_terms()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT public.is_guest() OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND (onboarded OR tos_accepted_at IS NOT NULL)
  )
$function$
;
CREATE OR REPLACE FUNCTION public.is_guest()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false)
$function$
;
CREATE OR REPLACE FUNCTION public.keep_admin_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.is_founder := false; NEW.suspended_until := NULL;
  ELSE NEW.is_founder := OLD.is_founder; NEW.suspended_until := OLD.suspended_until; END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.keep_feed_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.reaction_counts := '{}'::jsonb; ELSE NEW.reaction_counts := OLD.reaction_counts; END IF;
  IF TG_TABLE_NAME = 'forum_topics' THEN
    IF TG_OP = 'INSERT' THEN NEW.shared_position := NULL; ELSE NEW.shared_position := OLD.shared_position; END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.under := OLD.under;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.keep_hidden_flag()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.current_user_is_staff() THEN
    IF TG_OP = 'INSERT' THEN NEW.is_hidden := false; ELSE NEW.is_hidden := OLD.is_hidden; END IF;
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.keep_social_counts()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'published_games' THEN
    IF TG_OP = 'INSERT' THEN NEW.play_count := 0; ELSE NEW.play_count := OLD.play_count; END IF;
  ELSIF TG_TABLE_NAME = 'custom_pieces' THEN
    IF TG_OP = 'INSERT' THEN NEW.comment_count := 0; ELSE NEW.comment_count := OLD.comment_count; END IF;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.keep_staff_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF public.current_user_is_staff() THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'profiles' THEN
    IF TG_OP = 'INSERT' THEN NEW.is_founder := false; NEW.suspended_until := NULL;
    ELSE NEW.is_founder := OLD.is_founder; NEW.suspended_until := OLD.suspended_until; NEW.created_at := OLD.created_at; END IF;
  ELSIF TG_TABLE_NAME = 'published_games' THEN
    IF TG_OP = 'INSERT' THEN NEW.is_hidden := false; NEW.is_featured := false; NEW.like_count := 0; NEW.comment_count := 0;
    ELSE NEW.is_hidden := OLD.is_hidden; NEW.is_featured := OLD.is_featured; NEW.like_count := OLD.like_count; NEW.comment_count := OLD.comment_count; END IF;
  ELSIF TG_TABLE_NAME = 'custom_pieces' THEN
    IF TG_OP = 'INSERT' THEN NEW.is_hidden := false; NEW.is_featured := false; NEW.like_count := 0; NEW.play_count := 0;
    ELSE NEW.is_hidden := OLD.is_hidden; NEW.is_featured := OLD.is_featured; NEW.like_count := OLD.like_count; NEW.play_count := OLD.play_count; END IF;
  ELSIF TG_TABLE_NAME = 'forum_topics' THEN
    IF TG_OP = 'INSERT' THEN NEW.is_featured := false; NEW.is_pinned := false; NEW.is_announcement := false; NEW.update_kind := NULL; NEW.like_count := 0; NEW.reply_count := 0;
    ELSE NEW.is_featured := OLD.is_featured; NEW.is_pinned := OLD.is_pinned; NEW.is_announcement := OLD.is_announcement; NEW.update_kind := OLD.update_kind;
         NEW.like_count := OLD.like_count; NEW.reply_count := OLD.reply_count; NEW.last_activity_at := OLD.last_activity_at; END IF;
  ELSIF TG_TABLE_NAME = 'forum_replies' THEN
    IF TG_OP = 'INSERT' THEN NEW.like_count := 0; ELSE NEW.like_count := OLD.like_count; NEW.topic_id := OLD.topic_id; END IF;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.keep_to_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me uuid := auth.uid();
  owner_id uuid;
  r record;
BEGIN
  IF me IS NULL THEN RETURN NEW; END IF;  -- the game's own server
  EXECUTE format('SELECT ($1).%I::uuid', TG_ARGV[0]) INTO owner_id USING NEW;
  IF owner_id IS DISTINCT FROM me OR public.current_user_is_staff() THEN RETURN NEW; END IF;
  FOR r IN SELECT * FROM public.use_limits
    WHERE what = CASE TG_OP WHEN 'UPDATE' THEN 'edit ' ELSE '' END || TG_TABLE_NAME ORDER BY seconds LOOP
    IF NOT public.take_rate_limit(concat_ws(':', 'use', r.what, r.seconds, me), r.most, r.seconds) THEN
      IF r.seconds > 3600 THEN
        RAISE EXCEPTION 'That''s a lot for one day. Try again tomorrow.' USING ERRCODE = 'P0001';
      END IF;
      RAISE EXCEPTION 'That''s a lot at once. Try again in a few minutes.' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.no_slurs()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  col text;
  v jsonb;
  was jsonb;
  words text := '';
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  FOREACH col IN ARRAY TG_ARGV LOOP
    EXECUTE format('SELECT to_jsonb(($1).%I)', col) INTO v USING NEW;
    IF TG_OP = 'UPDATE' THEN
      EXECUTE format('SELECT to_jsonb(($1).%I)', col) INTO was USING OLD;
      CONTINUE WHEN v IS NOT DISTINCT FROM was;
    END IF;
    IF jsonb_typeof(v) = 'string' THEN
      words := concat_ws(E'\n', words, v #>> '{}');
    ELSIF jsonb_typeof(v) IN ('object', 'array') THEN
      words := concat_ws(E'\n', words, (
        SELECT string_agg(DISTINCT x #>> '{}', E'\n')
        FROM unnest(ARRAY['name', 'title', 'description', 'text', 'body', 'caption', 'movementSummary']) k,
             jsonb_path_query(v, ('lax $.**.' || k)::jsonpath) x
        WHERE jsonb_typeof(x) = 'string'));
    END IF;
  END LOOP;
  IF public.has_slur(words) THEN
    RAISE EXCEPTION 'That has a word we don''t allow here. Take it out and try again.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.only_our_pictures()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF (to_jsonb(NEW) ->> TG_ARGV[0]) ~ '"(imageUrl|white|black)"\s*:\s*"(?!/api/public/piece-img/[0-9a-f-]{36}/)' THEN
    RAISE EXCEPTION 'Pictures have to be uploaded here first.';
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $function$
;
CREATE OR REPLACE FUNCTION public.stamp_time()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN NEW.created_at := OLD.created_at;
  ELSE NEW.created_at := now(); END IF;
  IF TG_TABLE_NAME = 'solo_games' THEN NEW.ended_at := NEW.created_at; END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.take_rate_limit(_key text, _max integer, _seconds integer)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  INSERT INTO public.rate_limits AS r (key) VALUES (_key)
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE WHEN r.window_start < now() - make_interval(secs => _seconds) THEN 1 ELSE r.hits + 1 END,
    window_start = CASE WHEN r.window_start < now() - make_interval(secs => _seconds) THEN now() ELSE r.window_start END
  RETURNING hits <= _max;
$function$
;

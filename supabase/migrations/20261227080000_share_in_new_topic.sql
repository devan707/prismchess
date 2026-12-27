-- A player who put a game or piece in a new forum topic got an error instead of a topic.
-- Only this one check changes. Going back: run check_shared() from 20261226010000 again.
CREATE OR REPLACE FUNCTION public.check_shared()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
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
END $$;
REVOKE ALL ON FUNCTION public.check_shared() FROM PUBLIC, anon, authenticated;

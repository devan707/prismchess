ALTER TABLE public.published_games ADD COLUMN IF NOT EXISTS cover_required boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS cover_draft boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS first_cover_at timestamptz;
UPDATE public.published_games SET first_cover_at = now() WHERE cover_url IS NOT NULL AND first_cover_at IS NULL;
CREATE TABLE public.first_cover_drawings (game_id uuid PRIMARY KEY REFERENCES public.published_games(id) ON DELETE CASCADE, drawing_id uuid NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.first_cover_drawings TO service_role;
ALTER TABLE public.first_cover_drawings ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.cover_publish_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF TG_OP='INSERT' THEN NEW.cover_required:=true; NEW.cover_draft:=true; NEW.is_hidden:=true;
 ELSE
  NEW.cover_required:=OLD.cover_required;
  IF current_user NOT IN ('postgres','service_role') THEN NEW.cover_draft:=OLD.cover_draft; NEW.first_cover_at:=OLD.first_cover_at; END IF;
 END IF;
 IF NEW.cover_url IS NOT NULL AND NEW.first_cover_at IS NULL THEN NEW.first_cover_at:=now(); END IF;
 IF NEW.cover_draft THEN NEW.is_hidden:=true; END IF;
 IF NEW.cover_required AND NEW.cover_url IS NULL THEN
  IF TG_OP='UPDATE' AND OLD.cover_url IS NOT NULL AND NOT OLD.is_hidden AND NOT NEW.is_hidden THEN RAISE EXCEPTION 'Add a replacement cover before removing this one.'; END IF;
  NEW.is_hidden:=true;
 END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.cover_publish_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER zz_cover_publish_guard BEFORE INSERT OR UPDATE ON public.published_games FOR EACH ROW EXECUTE FUNCTION public.cover_publish_guard();
CREATE FUNCTION public.claim_first_cover(_user uuid, _game uuid, _drawing uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 PERFORM 1 FROM public.published_games WHERE id=_game AND author_id=_user AND first_cover_at IS NULL AND now()>='2027-01-01T00:00:00Z' AND now()<'2027-01-15T00:00:00Z' FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO public.first_cover_drawings(game_id,drawing_id) VALUES(_game,_drawing) ON CONFLICT(game_id) DO NOTHING;
 RETURN FOUND;
 END $$;
CREATE FUNCTION public.publish_covered_game(_user uuid, _game uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE g public.published_games; BEGIN
 SELECT * INTO g FROM public.published_games WHERE id=_game AND author_id=_user FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'You can only publish your own game.'; END IF;
 IF EXISTS (SELECT 1 FROM public.profiles WHERE id=_user AND suspended_until>now()) THEN RAISE EXCEPTION 'Your account cannot publish right now.'; END IF;
 IF g.cover_url IS NULL OR NOT EXISTS(SELECT 1 FROM public.art_uploads WHERE kind='cover' AND target_id=_game AND status='approved') THEN RAISE EXCEPTION 'Add an approved cover before making your game public.'; END IF;
 IF g.cover_draft THEN UPDATE public.published_games SET cover_draft=false,is_hidden=false,created_at=now() WHERE id=_game RETURNING * INTO g; END IF;
 RETURN jsonb_build_object('id',g.id,'slug',g.slug,'name',g.name);
 END $$;
REVOKE ALL ON FUNCTION public.claim_first_cover(uuid,uuid,uuid), public.publish_covered_game(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_first_cover(uuid,uuid,uuid), public.publish_covered_game(uuid,uuid) TO service_role;
-- Three small holes. Can run twice.
-- 1. Sharing something the Wizard made brings 100 shards, once. The mark that says so can be set by hand, so
--    it only counts for someone who has used shards, which is what the Wizard takes.
-- 2. A new request can't arrive as if staff had looked at it already.
-- 3. Someone suspended can't change the name or picture others see. Their own choices, such as emails, still work.
DO $$
DECLARE f text := pg_get_functiondef('public.open_chest(uuid)'::regprocedure);
  old text := '''wizard-share'', 100 WHERE
           EXISTS';
  new text := '''wizard-share'', 100 WHERE c.used > 0 AND (
           EXISTS';
  old_end text := '''wizard'' = ANY (g.made_with) AND NOT g.is_hidden)';
BEGIN
  IF position('c.used > 0' IN f) > 0 THEN RETURN; END IF;
  IF position(old IN f) = 0 OR position(old_end IN f) = 0 THEN RAISE EXCEPTION 'open_chest is not the one this was written for'; END IF;
  EXECUTE replace(replace(f, old, new), old_end, old_end || ')');
END $$;

CREATE OR REPLACE FUNCTION public.start_request()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.talk := '[]'::jsonb; NEW.asked_at := NULL; NEW.heard_at := NULL;
    NEW.list_state := NULL; NEW.list_note := NULL; NEW.list_told_at := NULL; NEW.list_unclear := false;
    NEW.status := 'pending'; NEW.admin_note := NULL; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.keep_name_while_suspended()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF current_user = 'authenticated' AND NEW.id = auth.uid() AND OLD.suspended_until > now() THEN
    NEW.username := OLD.username; NEW.display_name := OLD.display_name;
    NEW.avatar := OLD.avatar; NEW.avatar_url := OLD.avatar_url;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS keep_name_while_suspended ON public.profiles;
CREATE TRIGGER keep_name_while_suspended BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.keep_name_while_suspended();

-- What's been taken care of shouldn't stay unread in the staff's bell, whoever took care of it: the
-- staff, an NPC or somebody working in the database. A notice says what it's about in
-- metadata.about, and goes to read when that is answered or closed.
CREATE OR REPLACE FUNCTION public.clear_staff_notices(_about uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  UPDATE public.notifications SET read_at = now() WHERE read_at IS NULL AND metadata->>'about' = _about::text
$$;
REVOKE ALL ON FUNCTION public.clear_staff_notices(uuid) FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS notifications_about_idx ON public.notifications ((metadata->>'about')) WHERE read_at IS NULL;

CREATE OR REPLACE FUNCTION public.staff_notice_done()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.clear_staff_notices(OLD.id);
  ELSIF TG_TABLE_NAME = 'support_answers' THEN
    PERFORM public.clear_staff_notices(NEW.message_id);
  ELSE
    PERFORM public.clear_staff_notices(NEW.id);
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.staff_notice_done() FROM PUBLIC, anon, authenticated;

-- A request: once there's a reply, or it's closed.
DROP TRIGGER IF EXISTS staff_notice_done ON public.piece_ability_requests;
CREATE TRIGGER staff_notice_done AFTER UPDATE OF status, admin_note ON public.piece_ability_requests
  FOR EACH ROW WHEN (NEW.status <> 'pending' OR NEW.admin_note IS NOT NULL) EXECUTE FUNCTION public.staff_notice_done();
DROP TRIGGER IF EXISTS staff_notice_gone ON public.piece_ability_requests;
CREATE TRIGGER staff_notice_gone AFTER DELETE ON public.piece_ability_requests FOR EACH ROW EXECUTE FUNCTION public.staff_notice_done();

-- A support message: once it's answered or closed.
DROP TRIGGER IF EXISTS staff_notice_done ON public.support_messages;
CREATE TRIGGER staff_notice_done AFTER UPDATE OF status ON public.support_messages
  FOR EACH ROW WHEN (NEW.status <> 'open') EXECUTE FUNCTION public.staff_notice_done();
DROP TRIGGER IF EXISTS staff_notice_done ON public.support_answers;
CREATE TRIGGER staff_notice_done AFTER INSERT ON public.support_answers FOR EACH ROW EXECUTE FUNCTION public.staff_notice_done();

-- A report: once it's settled.
DROP TRIGGER IF EXISTS staff_notice_done ON public.reports;
CREATE TRIGGER staff_notice_done AFTER UPDATE OF status ON public.reports
  FOR EACH ROW WHEN (NEW.status <> 'open') EXECUTE FUNCTION public.staff_notice_done();

-- One notice stands for all waiting pictures, and one for all waiting NPC answers. Each goes with the last one.
CREATE OR REPLACE FUNCTION public.staff_queue_empty()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF TG_TABLE_NAME = 'art_uploads' THEN
    IF NOT EXISTS (SELECT 1 FROM public.art_uploads WHERE status = 'pending') THEN
      UPDATE public.notifications SET read_at = now() WHERE kind = 'art_waiting' AND read_at IS NULL;
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.npc_replies WHERE status = 'waiting') THEN
    UPDATE public.notifications SET read_at = now() WHERE kind = 'npc_waiting' AND read_at IS NULL;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.staff_queue_empty() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS staff_queue_empty ON public.art_uploads;
CREATE TRIGGER staff_queue_empty AFTER UPDATE OF status OR DELETE ON public.art_uploads FOR EACH STATEMENT EXECUTE FUNCTION public.staff_queue_empty();
DROP TRIGGER IF EXISTS staff_queue_empty ON public.npc_replies;
CREATE TRIGGER staff_queue_empty AFTER UPDATE OF status OR DELETE ON public.npc_replies FOR EACH STATEMENT EXECUTE FUNCTION public.staff_queue_empty();

-- What's unread now: tie each request notice to its request, then clear what's done.
UPDATE public.notifications n SET metadata = n.metadata || jsonb_build_object('about', q.id)
  FROM public.piece_ability_requests q
 WHERE n.kind = 'ability_request' AND n.read_at IS NULL AND n.metadata->>'about' IS NULL
   AND n.body = q.request_text AND n.created_at BETWEEN q.created_at AND q.created_at + interval '1 minute';
UPDATE public.notifications n SET read_at = now()
  FROM public.piece_ability_requests q
 WHERE n.read_at IS NULL AND n.metadata->>'about' = q.id::text AND (q.status <> 'pending' OR q.admin_note IS NOT NULL);
UPDATE public.notifications SET read_at = now()
 WHERE kind = 'art_waiting' AND read_at IS NULL AND NOT EXISTS (SELECT 1 FROM public.art_uploads WHERE status = 'pending');

-- Test copy only: notes which rows changed, so open pages can update.
CREATE SCHEMA testcopy;
CREATE TABLE testcopy.changes (seq bigserial, tbl text, op text, key jsonb);
CREATE FUNCTION testcopy.note() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN INSERT INTO testcopy.changes(tbl, op, key) VALUES (TG_TABLE_NAME, TG_OP, jsonb_build_object('id', NEW.id)); RETURN NEW; END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['matches','match_moves','match_events','match_chat_messages','dm_threads','dm_messages'] LOOP
    EXECUTE format('CREATE TRIGGER zz_testcopy AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION testcopy.note()', t);
  END LOOP; END $$;

-- The rules files and the made-up data each bring the same three starter topics. Keep one of each.
DELETE FROM public.forum_topics a USING public.forum_topics b WHERE a.title = b.title AND a.author_id = b.author_id AND a.id > b.id;
-- A few made-up posts, so the forum looks used.
INSERT INTO public.forum_topics (id, author_id, title, body, created_at, last_activity_at) VALUES
  ('00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-000000000002', 'How do you stop a Dragon early?', 'I keep losing a rook to it in the first ten moves. What do you open with?', now() - interval '2 days', now() - interval '2 days'),
  ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-000000000001', 'My frog piece jumps three squares', 'It leaps over anything. Is that too strong on a 6×6 board?', now() - interval '5 hours', now() - interval '5 hours');
INSERT INTO public.forum_replies (topic_id, author_id, body, created_at) VALUES
  ('00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-000000000005', 'Keep a knight next to your king. It takes the square the Dragon wants.', now() - interval '1 day'),
  ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-000000000003', 'On 6×6 it can reach most of the board in two moves, so I would make it worth four points.', now() - interval '2 hours');
UPDATE public.forum_topics t SET last_activity_at = (SELECT max(created_at) FROM public.forum_replies r WHERE r.topic_id = t.id) WHERE EXISTS (SELECT 1 FROM public.forum_replies r WHERE r.topic_id = t.id);

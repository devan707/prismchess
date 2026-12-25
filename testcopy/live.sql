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

-- Ivy and Basil, to see the reminders. Ivy has done nothing yet. Basil shared a game and has been away.
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-4000-8000-00000000000a', 'ivy@prism.test'), ('00000000-0000-4000-8000-00000000000b', 'basil@prism.test') ON CONFLICT DO NOTHING;
UPDATE public.profiles SET username = v.username, display_name = v.name, onboarded = true, age_confirmed = true, avatar = v.avatar,
  tos_version = p.tos_version, privacy_version = p.privacy_version, tos_accepted_at = now(), email_choice_at = now()
  FROM (VALUES ('00000000-0000-4000-8000-00000000000a'::uuid, 'ivy_pawn', 'Ivy Pawn', NULL), ('00000000-0000-4000-8000-00000000000b'::uuid, 'basil_stone', 'Basil Stone', '♜')) v(id, username, name, avatar),
       (SELECT tos_version, privacy_version FROM public.profiles WHERE id = '00000000-0000-4000-8000-000000000002') p
 WHERE profiles.id = v.id;
INSERT INTO public.published_games (id, author_id, slug, name, description, design)
  SELECT '00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-00000000000b', 'siege-at-dawn-b1', 'Siege at Dawn', 'Castle Siege, with a faster start.', design FROM public.published_games WHERE slug = 'castle-siege-jqopj';
INSERT INTO public.game_comments (game_id, author_id, body) VALUES
  ('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-000000000002', 'The Trebuchets make the first ten moves so tense. Did you try it on a smaller board?');
INSERT INTO public.notifications (user_id, kind, title, body, link, created_at) VALUES
  ('00000000-0000-4000-8000-00000000000b', 'made_liked', 'Quiet Otter likes your game', 'Siege at Dawn', '/g/siege-at-dawn-b1', now() - interval '3 hours'),
  ('00000000-0000-4000-8000-00000000000b', 'game_comment', 'Mossy Rook commented on your game', 'Siege at Dawn', '/g/siege-at-dawn-b1', now() - interval '1 hour');

-- A made-up post that three players reported, so the hidden post screens can be looked at.
ALTER TABLE public.forum_topics  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.forum_replies ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.game_comments ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
INSERT INTO public.forum_topics (id, author_id, title, body, is_hidden)
VALUES ('00000000-0000-4000-8000-00000000f0ff', '00000000-0000-4000-8000-000000000001', 'Buy cheap rooks here', 'A made-up spam post for looking at the hidden screens.', true);
INSERT INTO public.reports (reporter_id, target_type, target_id, reason)
SELECT id, 'forum_topic', '00000000-0000-4000-8000-00000000f0ff', 'Spam' FROM auth.users
WHERE id IN ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004');

-- Everyone but Penny has seen the newest terms, so the notice doesn't cover each page we look at.
UPDATE public.profiles SET tos_version = '2026-12-25', privacy_version = '2026-12-25' WHERE onboarded AND id <> '00000000-0000-4000-8000-000000000003';

-- A short game with only pawns and kings, one move from promoting, to look at that box.
INSERT INTO public.published_games (id, author_id, slug, name, description, design, created_at) VALUES
  ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-000000000005', 'pawn-race', 'Pawn Race', 'Only pawns and kings, one step from the last row.',
   '{"rows":8,"cols":8,"customPieces":[],"reserves":{"w":{},"b":{}},"placements":[{"r":0,"c":4,"pieceId":"K","color":"w"},{"r":6,"c":0,"pieceId":"P","color":"w"},{"r":1,"c":3,"pieceId":"P","color":"w"},{"r":7,"c":6,"pieceId":"K","color":"b"},{"r":1,"c":7,"pieceId":"P","color":"b"},{"r":6,"c":4,"pieceId":"P","color":"b"}]}', now() - interval '3 days');
INSERT INTO public.matches (id, host_id, guest_id, design, design_name, time_control, status, visibility, host_color, turn, white_time_ms, black_time_ms, last_clock_update_at, started_at, ready_w, ready_b)
  SELECT '00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', design, 'Pawn Race', '3day', 'active', 'link', 'w', 'w', 259200000, 259200000, now(), now(), true, true
  FROM public.published_games WHERE slug = 'pawn-race';

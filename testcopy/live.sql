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

-- Made-up support messages, one for each way an answer can or can't get there.
DELETE FROM public.support_messages;
INSERT INTO public.support_messages (user_id, topic, message, reply_email, created_at, reply_key_hash, reply_until) VALUES
  (NULL, 'bug', 'I added a knight and a second one showed up across the board. Why?', NULL, now() - interval '6 hours', NULL, NULL),
  ('00000000-0000-4000-8000-000000000002', 'idea', 'Could the Dragon get its own sound when it flies?', NULL, now() - interval '5 hours', NULL, NULL),
  (NULL, 'other', 'My son loves the Wizard. Is there a way to print the pieces?', 'made-up-parent@example.com', now() - interval '3 hours', md5('a') || md5('b'), now() + interval '89 days'),
  (NULL, 'bug', 'The board went dark after I turned my tablet.', 'made-up-tablet@example.com', now() - interval '95 days', md5('c') || md5('d'), now() - interval '5 days');
INSERT INTO public.support_answers (message_id, body, via, sent_by, created_at)
  SELECT id, 'Not yet, but I like it. I''ll look into it.', 'device', '00000000-0000-4000-8000-000000000009', now() - interval '1 hour' FROM public.support_messages WHERE reply_email = 'made-up-parent@example.com';
-- Nobody gets the notice about new terms or the news question here, except Penny, whose page is about it.
UPDATE public.profiles SET tos_version = '2026-12-25', privacy_version = '2026-12-25', email_choice_at = now()
  WHERE onboarded AND id <> '00000000-0000-4000-8000-000000000003';

-- The Christmas game, as it would be added to the live one.
INSERT INTO public.published_games (author_id, slug, name, description, design, cover_url, is_featured)
VALUES ('00000000-0000-4000-8000-000000000009', 'the-knight-before-christmas', 'The Knight Before Christmas', 'Santa''s side against Krampus, the old monster who visits the naughty. It''s normal chess with two surprises: the snowmen throw snowballs, and the jingle bell horses can fly.', '{"rows":8,"cols":8,"placements":[{"color":"w","pieceId":"R","r":0,"c":0},{"color":"w","pieceId":"u:snowman","r":1,"c":0},{"color":"b","pieceId":"u:snowman","r":6,"c":0},{"color":"b","pieceId":"R","r":7,"c":0},{"color":"w","pieceId":"u:bell-horse","r":0,"c":1},{"color":"w","pieceId":"u:snowman","r":1,"c":1},{"color":"b","pieceId":"u:snowman","r":6,"c":1},{"color":"b","pieceId":"u:bell-horse","r":7,"c":1},{"color":"w","pieceId":"B","r":0,"c":2},{"color":"w","pieceId":"u:snowman","r":1,"c":2},{"color":"b","pieceId":"u:snowman","r":6,"c":2},{"color":"b","pieceId":"B","r":7,"c":2},{"color":"w","pieceId":"Q","r":0,"c":3},{"color":"w","pieceId":"u:snowman","r":1,"c":3},{"color":"b","pieceId":"u:snowman","r":6,"c":3},{"color":"b","pieceId":"Q","r":7,"c":3},{"color":"w","pieceId":"K","r":0,"c":4},{"color":"w","pieceId":"u:snowman","r":1,"c":4},{"color":"b","pieceId":"u:snowman","r":6,"c":4},{"color":"b","pieceId":"K","r":7,"c":4},{"color":"w","pieceId":"B","r":0,"c":5},{"color":"w","pieceId":"u:snowman","r":1,"c":5},{"color":"b","pieceId":"u:snowman","r":6,"c":5},{"color":"b","pieceId":"B","r":7,"c":5},{"color":"w","pieceId":"u:bell-horse","r":0,"c":6},{"color":"w","pieceId":"u:snowman","r":1,"c":6},{"color":"b","pieceId":"u:snowman","r":6,"c":6},{"color":"b","pieceId":"u:bell-horse","r":7,"c":6},{"color":"w","pieceId":"R","r":0,"c":7},{"color":"w","pieceId":"u:snowman","r":1,"c":7},{"color":"b","pieceId":"u:snowman","r":6,"c":7},{"color":"b","pieceId":"R","r":7,"c":7}],"reserves":{"w":{},"b":{}},"customPieces":[{"id":"u:snowman","name":"Snowman","glyph":"⛄","emoji":true,"special":"pawn","facesForward":true,"rangedCapture":{"spec":{"leaps":[{"dr":-2,"dc":0}]},"timing":"replace"},"look":{"from":"library","id":"christmas/snowman"},"fx":{"shot":"snowball"},"pointsOverride":1.5,"description":"A pawn made of snow, with good aim. Walk up to one and you''ll get a snowball in the face."},{"id":"u:bell-horse","name":"Jingle Bell Horse","glyph":"🐴","emoji":true,"facesForward":true,"options":[{"kind":"move-or-capture","condition":"none","steps":[{"captures":true,"direction":{"kind":"absolute","dir":"any-orth"},"distance":2,"jumps":true},{"captures":true,"direction":{"kind":"relative","rel":"any-perp"},"distance":1,"jumps":true}]},{"kind":"move-or-capture","condition":"none","steps":[{"captures":true,"direction":{"kind":"absolute","dir":"any-orth"},"distance":2,"jumps":true}]}],"look":{"from":"library","id":"christmas/bell-horse"},"fx":{"move":"jingle"},"pointsOverride":4,"description":"Santa''s fastest helper. You''ll hear it coming."}],"art":{"set":"christmas","board":"snow","looks":{"K":{"from":"library","id":"christmas/santa-and-krampus"},"Q":{"from":"library","id":"christmas/christmas-queen"},"R":{"from":"library","id":"christmas/christmas-tree"},"B":{"from":"library","id":"christmas/candy-cane"}}}}'::jsonb, '/covers/the-knight-before-christmas.jpg', true)
ON CONFLICT (slug) DO NOTHING;

-- A few players who kept a Christmas badge, one of them with a very long name.
INSERT INTO public.player_badges (user_id, badge, gift) VALUES
  ('00000000-0000-4000-8000-000000000005', 'christmas-2026-krampus', 'christmas-2026'),
  ('00000000-0000-4000-8000-000000000003', 'christmas-2026-santa', 'christmas-2026'),
  ('00000000-0000-4000-8000-000000000001', 'christmas-2026-bell', 'christmas-2026'),
  ('00000000-0000-4000-8000-000000000007', 'christmas-2026-bell', 'christmas-2026');
UPDATE public.profiles SET display_name = 'Augustina of the Seven Snowy Hills' WHERE id = '00000000-0000-4000-8000-000000000007';
INSERT INTO public.forum_replies (topic_id, author_id, body) VALUES
  ('00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-000000000007', 'Trade a bishop for it when you can. It is worth more than it looks.'),
  ('00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-000000000001', 'I put a pawn on its landing square.');
INSERT INTO public.forum_topics (id, author_id, title, body) VALUES
  ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-000000000007', 'Which badge did you keep?', 'I went with the bell.');

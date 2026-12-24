--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)


--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: -
--

INSERT INTO auth.users VALUES ('035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'owner@example.test', '{}', false, '2026-12-24 19:26:59.639451+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001', 'player1@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000002', 'player2@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000003', 'player3@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000004', 'player4@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000005', 'player5@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000006', 'player6@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000007', 'player7@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000008', 'player8@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000009', 'boss@prism.test', '{}', false, '2026-12-24 19:27:02.09709+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: admin_audit_log; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.admin_audit_log VALUES ('89a8fcf2-17fc-4bbb-b095-a83c3d47eda4', '00000000-0000-4000-8000-000000000009', 'published_game.flags', 'published_game', 'd81e7102-72f9-45c2-b77a-7a63ca3b742d', '{"is_featured": true}', '2026-12-24 19:27:05.939994+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: ai_daily_use; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: ai_playbook_stats; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: ai_training_games; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: custom_pieces; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.custom_pieces VALUES ('acaf07e0-d451-4133-b29c-e05209e80c03', '00000000-0000-4000-8000-000000000001', 'ferret-r0ft2', 'Ferret', 'Hops two squares in any straight line.', '{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}', 'public', 1, 0, '2026-12-24 19:27:05.514839+00', '2026-12-24 19:27:05.544412+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('450fef47-6a83-4bd0-812a-b9d38e2612a1', '00000000-0000-4000-8000-000000000002', 'comet-ucy6d', 'Comet', 'Slides up to four squares on a diagonal.', '{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}', 'public', 2, 0, '2026-12-24 19:27:05.554373+00', '2026-12-24 19:27:05.589081+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('6ade1997-e570-4a60-811f-8a65bd76f88e', '00000000-0000-4000-8000-000000000003', 'lantern-9rkga', 'Lantern', 'Steps one square any way.', '{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": -1, "dr": -1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": -1}, {"dc": -1, "dr": 0}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 1}]}}', 'public', 3, 0, '2026-12-24 19:27:05.5999+00', '2026-12-24 19:27:05.657151+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('fc1b249c-5c88-4cc6-bcb6-61102d061743', '00000000-0000-4000-8000-000000000004', 'heron-nyapy', 'Heron', 'Leaps three forward or back, one to the side.', '{"id": "u:heron", "name": "Heron", "emoji": true, "glyph": "🦩", "movement": {"leaps": [{"dc": 1, "dr": 3}, {"dc": -1, "dr": 3}, {"dc": 1, "dr": -3}, {"dc": -1, "dr": -3}]}}', 'public', 3, 0, '2026-12-24 19:27:05.669666+00', '2026-12-24 19:27:05.717376+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: forum_topics; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_topics VALUES ('4cd45604-b068-4e79-8559-6cc6da3f60d1', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🎨 Share Your Custom Games', 'Built something wild in the sandbox? Post it here!

Use the **Share** button on the play screen to attach your design — other players will be able to load it with one tap. The most interesting submissions may be promoted to the Featured Game spotlight.', 0, 0, '2026-12-24 19:26:59.837679+00', '2026-12-24 19:26:59.837679+00', '2026-12-24 19:26:59.837679+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('4143cf1f-d9e8-413d-95ff-2f3e2843d45a', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🔺 Welcome to Prism Chess', 'Welcome, challenger.

This is the community hub for Prism Chess. Use it to share variant designs, swap strategy, and report bugs.

A few starter threads:
• Featured Game — spotlighted variants chosen by the admins.
• Share Your Custom Games — post your sandbox creations and let others play them.

Have fun, and may your light split many ways.', 0, 0, '2026-12-24 19:26:59.835416+00', '2026-12-24 19:26:59.835416+00', '2026-12-24 19:26:59.873346+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('62c6e492-9733-4b43-a6a0-5810f0d43d36', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '⭐ Featured Game: Grand Menagerie', 'This month''s featured game is **Grand Menagerie** — a 12×12 showcase of every custom piece in Prism Chess. Juggernauts anchor the wings, shapeshifter pawns lead the charge, and dragons + archers add bite to the middle game.

Load it from the home screen and try it against the AI. Share your favorite moments below!

*As more players submit their own designs, we''ll cycle new ones into the spotlight.*', 0, 0, '2026-12-24 19:26:59.836825+00', '2026-12-24 19:26:59.836825+00', '2026-12-24 19:26:59.876108+00', NULL, NULL, true, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('bde83106-12fc-40c2-9661-8e148210d100', '00000000-0000-4000-8000-000000000009', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', 1, 0, '2026-12-24 19:27:07.090727+00', '2026-12-24 19:27:07.068404+00', '2026-12-24 19:27:07.090727+00', NULL, NULL, false, false, NULL, false, true, 'updates', '[]', 'update') ON CONFLICT DO NOTHING;


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.announcements VALUES ('38a77912-fd70-4c7a-8794-ff846c0a674b', 'We''re live — and you''re early.', 'Prism Chess just opened its doors. Custom pieces, custom variants, AI play, and friend challenges are all here today. Jump into the forum, share what you build, and help steer where this goes next.', NULL, NULL, 'welcome', true, true, NULL, '2026-12-24 19:27:01.174088+00', NULL, '2026-12-24 19:27:01.174088+00', '2026-12-24 19:27:01.174088+00', '[]', false) ON CONFLICT DO NOTHING;
INSERT INTO public.announcements VALUES ('ce341a97-aff5-4042-a44a-e40949a49127', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', NULL, NULL, 'update', false, true, 'bde83106-12fc-40c2-9661-8e148210d100', '2026-12-24 19:27:07.073337+00', '00000000-0000-4000-8000-000000000009', '2026-12-24 19:27:07.073337+00', '2026-12-24 19:27:07.073337+00', '[]', true) ON CONFLICT DO NOTHING;


--
-- Data for Name: announcement_reads; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: art_uploads; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: blocks; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: creation_plays; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: dm_threads; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.dm_threads VALUES ('f056df65-25be-4d7a-95cb-a4e4e504d30f', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:27:07.045825+00', '2026-12-24 19:27:07.034118+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: dm_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.dm_messages VALUES ('41582c27-8f88-4c5c-bffc-949ba8d5f5d5', 'f056df65-25be-4d7a-95cb-a4e4e504d30f', '00000000-0000-4000-8000-000000000002', 'Good game! Your move in The Menagerie.', '2026-12-24 19:27:07.045825+00', NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: email_subscribers; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_likes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_replies; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_replies VALUES ('bfc457ad-ae61-4f43-ae92-4960bf3e4215', 'bde83106-12fc-40c2-9661-8e148210d100', '00000000-0000-4000-8000-000000000003', 'The Prism set looks great.', 0, '2026-12-24 19:27:07.090727+00', '2026-12-24 19:27:07.090727+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: friendships; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.friendships VALUES ('2ee67131-8d8f-4b3f-bad6-773dc0460475', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'pending', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:27:06.970101+00', '2026-12-24 19:27:06.970101+00') ON CONFLICT DO NOTHING;
INSERT INTO public.friendships VALUES ('4c471747-2a21-4402-9119-be4516363588', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'accepted', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:27:06.986952+00', '2026-12-24 19:27:07.015664+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: published_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.published_games VALUES ('579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000003', 'tiny-lanterns-dqlkw', 'Tiny Lanterns', 'A small board and a slow glow.', '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": 0, "dr": 1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}}]}', NULL, 3, 1, '2026-12-24 19:27:06.136628+00', '2026-12-24 19:27:06.188647+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000002', 'comet-clash-0i11r', 'Comet Clash', 'Bishops with a shorter fuse.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}]}', NULL, 4, 1, '2026-12-24 19:27:05.965977+00', '2026-12-24 19:27:06.060467+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('d81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000001', 'ferret-frenzy-mtes2', 'Ferret Frenzy', 'Knights are gone. Ferrets hop in.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}]}', NULL, 5, 1, '2026-12-24 19:27:05.738359+00', '2026-12-24 19:27:05.934248+00', false, true, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: game_comments; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_comments VALUES ('afdb6a43-dd5c-4619-9cbe-2593869323bf', 'd81e7102-72f9-45c2-b77a-7a63ca3b742d', NULL, '00000000-0000-4000-8000-000000000005', 'Great fun on a phone.', '2026-12-24 19:27:05.821667+00', '2026-12-24 19:27:05.821667+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('c734aa36-628f-4d5f-b5eb-85a9378c9e0e', '853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', NULL, '00000000-0000-4000-8000-000000000006', 'Lost twice, loved it.', '2026-12-24 19:27:06.060467+00', '2026-12-24 19:27:06.060467+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('a0e8fb96-f462-4b5c-aa36-d8a559262755', '579b4dd0-c234-447d-96ad-bf16887d82b2', NULL, '00000000-0000-4000-8000-000000000007', 'Short and mean. More please!', '2026-12-24 19:27:06.188647+00', '2026-12-24 19:27:06.188647+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: game_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_likes VALUES ('d81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000004', '2026-12-24 19:27:05.752656+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:27:05.767078+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:27:05.780837+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:27:05.795147+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:27:05.809913+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:27:05.980401+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:27:06.005176+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:27:06.024522+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:27:06.046804+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:27:06.150022+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:27:06.162189+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:27:06.178873+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: matches; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.matches VALUES ('49daf52d-108c-46e0-b078-365268cbd9d9', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {"X": 2}, "w": {"X": 2}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "A"}, {"c": 1, "r": 0, "color": "w", "pieceId": "D"}, {"c": 2, "r": 0, "color": "w", "pieceId": "W"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Z"}, {"c": 4, "r": 0, "color": "w", "pieceId": "G"}, {"c": 5, "r": 0, "color": "w", "pieceId": "W"}, {"c": 6, "r": 0, "color": "w", "pieceId": "D"}, {"c": 7, "r": 0, "color": "w", "pieceId": "A"}, {"c": 0, "r": 7, "color": "b", "pieceId": "A"}, {"c": 1, "r": 7, "color": "b", "pieceId": "D"}, {"c": 2, "r": 7, "color": "b", "pieceId": "W"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Z"}, {"c": 4, "r": 7, "color": "b", "pieceId": "L"}, {"c": 5, "r": 7, "color": "b", "pieceId": "W"}, {"c": 6, "r": 7, "color": "b", "pieceId": "D"}, {"c": 7, "r": 7, "color": "b", "pieceId": "A"}, {"c": 0, "r": 1, "color": "w", "pieceId": "S"}, {"c": 0, "r": 6, "color": "b", "pieceId": "S"}, {"c": 1, "r": 1, "color": "w", "pieceId": "S"}, {"c": 1, "r": 6, "color": "b", "pieceId": "S"}, {"c": 2, "r": 1, "color": "w", "pieceId": "S"}, {"c": 2, "r": 6, "color": "b", "pieceId": "S"}, {"c": 3, "r": 1, "color": "w", "pieceId": "S"}, {"c": 3, "r": 6, "color": "b", "pieceId": "S"}, {"c": 4, "r": 1, "color": "w", "pieceId": "S"}, {"c": 4, "r": 6, "color": "b", "pieceId": "S"}, {"c": 5, "r": 1, "color": "w", "pieceId": "S"}, {"c": 5, "r": 6, "color": "b", "pieceId": "S"}, {"c": 6, "r": 1, "color": "w", "pieceId": "S"}, {"c": 6, "r": 6, "color": "b", "pieceId": "S"}, {"c": 7, "r": 1, "color": "w", "pieceId": "S"}, {"c": 7, "r": 6, "color": "b", "pieceId": "S"}], "customPieces": []}', 'The Menagerie', '3day', 'active', 'link', 'w', 'w', 259200000, 259200000, '2026-12-24 19:27:06.906+00', NULL, NULL, false, 'hAVxunGgZuU4Oyew', '2026-12-24 19:27:06.655633+00', '2026-12-24 19:27:06.674+00', NULL, '2026-12-24 19:27:06.926125+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('2a59a8db-599a-4c8e-9fdf-ed1e05296a4b', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599940, 599945, '2026-12-24 19:27:06.449+00', 'b', 'checkmate', false, 'I__vwV87QVRjKl-q', '2026-12-24 19:27:06.252597+00', '2026-12-24 19:27:06.281+00', '2026-12-24 19:27:06.449+00', '2026-12-24 19:27:06.456517+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('f213df57-02e1-4d60-b419-a6a245ac6b09', '00000000-0000-4000-8000-000000000004', NULL, '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Mini', '3day', 'open', 'public', 'w', 'w', 259200000, 259200000, NULL, NULL, NULL, false, 'SYDhVWuva4NtbpWE', '2026-12-24 19:27:06.938613+00', NULL, NULL, '2026-12-24 19:27:06.938613+00', '2026-12-27 19:27:06.936+00', false, false) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('99a45d82-76f7-40c9-8770-f6fad5bc7408', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599952, 599946, '2026-12-24 19:27:06.632+00', 'b', 'checkmate', false, 'bvsNb0VKF_1curoy', '2026-12-24 19:27:06.469842+00', '2026-12-24 19:27:06.489+00', '2026-12-24 19:27:06.632+00', '2026-12-24 19:27:06.63858+00', NULL, true, true) ON CONFLICT DO NOTHING;


--
-- Data for Name: match_chat_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_events; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_moves; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.match_moves VALUES ('27dc6317-e903-4321-8883-b1fd5483fb4a', '2a59a8db-599a-4c8e-9fdf-ed1e05296a4b', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599968, '2026-12-24 19:27:06.369278+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('b4626335-f4a0-4fff-b1a2-536445d6980e', '2a59a8db-599a-4c8e-9fdf-ed1e05296a4b', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599970, '2026-12-24 19:27:06.399502+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('4706a850-863d-49c6-b5fa-a54c6b018436', '2a59a8db-599a-4c8e-9fdf-ed1e05296a4b', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599940, '2026-12-24 19:27:06.42658+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('12d2ab68-624e-4fc0-9d4f-77f3386e80ca', '2a59a8db-599a-4c8e-9fdf-ed1e05296a4b', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599945, '2026-12-24 19:27:06.451916+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('aa78f3f9-e4aa-4a8a-a286-74f49e5eebc6', '99a45d82-76f7-40c9-8770-f6fad5bc7408', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599979, '2026-12-24 19:27:06.554086+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('bb19bc9c-b3c8-4511-a9c2-86ef79c3691c', '99a45d82-76f7-40c9-8770-f6fad5bc7408', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599974, '2026-12-24 19:27:06.58117+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('dd5eda6b-1d30-4918-a24a-71c089292b2a', '99a45d82-76f7-40c9-8770-f6fad5bc7408', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599952, '2026-12-24 19:27:06.608977+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('5763ea08-16dc-4da1-bf87-3190727b846c', '99a45d82-76f7-40c9-8770-f6fad5bc7408', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599946, '2026-12-24 19:27:06.634424+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('f998277c-eabd-4bd9-8970-1b59cc3d487d', '49daf52d-108c-46e0-b078-365268cbd9d9', 0, '{"to": {"c": 0, "r": 2}, "from": {"c": 0, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:27:06.724974+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('2b51b73f-a6b7-4c75-b73f-75a80f4f19fb', '49daf52d-108c-46e0-b078-365268cbd9d9', 1, '{"to": {"c": 0, "r": 5}, "from": {"c": 0, "r": 6}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:27:06.769262+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('2c6b0cc0-1a35-4dd0-9bcc-5f6126817dbb', '49daf52d-108c-46e0-b078-365268cbd9d9', 2, '{"to": {"c": 1, "r": 2}, "from": {"c": 1, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:27:06.805735+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('107aa502-d59f-4676-a452-3aa1f577e105', '49daf52d-108c-46e0-b078-365268cbd9d9', 3, '{"to": {"c": 0, "r": 4}, "from": {"c": 0, "r": 5}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:27:06.839303+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('4761ec53-d171-444d-9f58-ef9d74249721', '49daf52d-108c-46e0-b078-365268cbd9d9', 4, '{"to": {"c": 2, "r": 2}, "from": {"c": 2, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:27:06.877484+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('aa61a12e-c4e5-4491-a93c-83f3b12da5f3', '49daf52d-108c-46e0-b078-365268cbd9d9', 5, '{"to": {"c": 0, "r": 3}, "from": {"c": 0, "r": 4}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:27:06.9216+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.notifications VALUES ('b8fc1c8f-b6d6-4579-806f-50f030295170', '00000000-0000-4000-8000-000000000001', 'variant_promoted', 'Your variant "Ferret Frenzy" is now a signature variant!', 'An admin promoted your variant into the signature collection. Players can now discover it on the home page.', '/g/ferret-frenzy-mtes2', '{"target_id": "d81e7102-72f9-45c2-b77a-7a63ca3b742d", "target_name": "Ferret Frenzy", "target_slug": "ferret-frenzy-mtes2", "target_type": "variant"}', NULL, '2026-12-24 19:27:05.946221+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('23edbc07-47a1-459b-b52d-27998092bdb4', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', 'Tap to start "Classic Chess".', '/multiplayer/2a59a8db-599a-4c8e-9fdf-ed1e05296a4b', '{}', NULL, '2026-12-24 19:27:06.292506+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('fa0e1d70-4b1f-435a-9442-99bb52d13bae', '00000000-0000-4000-8000-000000000003', 'match_joined', 'Test Player joined your game', 'Tap to start "Classic Chess".', '/multiplayer/99a45d82-76f7-40c9-8770-f6fad5bc7408', '{}', NULL, '2026-12-24 19:27:06.496153+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('fa228ccf-86d4-4e6b-a23b-42bed5af7eb0', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', '"The Menagerie" has started.', '/multiplayer/49daf52d-108c-46e0-b078-365268cbd9d9', '{}', NULL, '2026-12-24 19:27:06.680619+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('713d0ebb-b537-4b9f-aa36-985dbffb06e2', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:27:07.124778+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('1d12251a-977d-4b14-a9ea-a608ec7fa6ba', '00000000-0000-4000-8000-000000000009', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:27:07.124778+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: piece_ability_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: piece_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.piece_likes VALUES ('acaf07e0-d451-4133-b29c-e05209e80c03', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:27:05.544412+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('450fef47-6a83-4bd0-812a-b9d38e2612a1', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:27:05.578336+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('450fef47-6a83-4bd0-812a-b9d38e2612a1', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:27:05.589081+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('6ade1997-e570-4a60-811f-8a65bd76f88e', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:27:05.623831+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('6ade1997-e570-4a60-811f-8a65bd76f88e', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:27:05.637719+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('6ade1997-e570-4a60-811f-8a65bd76f88e', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:27:05.657151+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('fc1b249c-5c88-4cc6-bcb6-61102d061743', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:27:05.693561+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('fc1b249c-5c88-4cc6-bcb6-61102d061743', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:27:05.703033+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('fc1b249c-5c88-4cc6-bcb6-61102d061743', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:27:05.717376+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: play_notice_log; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profile_favorites; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000001', 'test_player', 'Test Player', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000002', 'mossy_rook', 'Mossy Rook', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000003', 'penny_forks', 'Penny Forks', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000004', 'quiet_otter', 'Quiet Otter', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000005', 'sir_blunder', 'Sir Blunder', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000006', 'nightowl64', 'Night Owl', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000007', 'gambit_gus', 'Gambit Gus', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000008', 'zugzwanda', 'Zugzwanda', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000009', 'test_boss', 'Test Boss', '2026-12-24 19:27:02.09709+00', '2026-12-24 19:27:02.103823+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:27:02.103823+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:27:02.103823+00', false, NULL, false, true, '2026-12-24 19:27:02.103823+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: push_subscriptions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: rate_limits; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.rate_limits VALUES ('support:648526b7a08ba46726be5d22ad2528e6', '2026-12-24 19:27:07.100462+00', 1) ON CONFLICT DO NOTHING;
INSERT INTO public.rate_limits VALUES ('support:all', '2026-12-24 19:27:07.106331+00', 1) ON CONFLICT DO NOTHING;


--
-- Data for Name: ratings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solo_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.solo_games VALUES ('0dc9eb0d-cba0-41a7-a4a4-81dc46cf988a', '00000000-0000-4000-8000-000000000001', '5x5', '{"cols": 5, "rows": 5, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "N"}, {"c": 0, "r": 4, "color": "b", "pieceId": "N"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 4, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 4, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "N"}, {"c": 3, "r": 4, "color": "b", "pieceId": "N"}, {"c": 4, "r": 0, "color": "w", "pieceId": "N"}, {"c": 4, "r": 4, "color": "b", "pieceId": "N"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 3, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 3, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 3, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 3, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 3, "color": "b", "pieceId": "P"}], "customPieces": []}', 'easy', 'w', 'w', 'resign', '[{"to": {"c": 1, "r": 2}, "from": {"c": 0, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 2}, "from": {"c": 2, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 4, "r": 2}, "from": {"c": 3, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 1}, "from": {"c": 1, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 3, "r": 0}, "from": {"c": 2, "r": 0}, "piece": {"id": "K", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 1}, "from": {"c": 0, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}]', 8, '2026-12-24 19:27:06.957943+00', '2026-12-24 19:27:06.957943+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: support_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.support_messages VALUES ('7b3f5423-888b-4a03-ac9a-ba36e633a440', '00000000-0000-4000-8000-000000000006', 'idea', 'Could we have a longer clock?', NULL, 'open', '2026-12-24 19:27:07.112893+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: topic_suggestions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.user_roles VALUES ('0ff88fe6-dd7b-4bca-860c-9dcbdb574232', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'admin', '2026-12-24 19:26:59.820995+00') ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles VALUES ('8c796ede-fd85-485b-acdb-db15f203ebe3', '00000000-0000-4000-8000-000000000009', 'admin', '2026-12-24 19:27:02.105095+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: variant_plays; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.variant_plays VALUES ('0ba2d2a2-e57c-4c82-8bff-02ba6cece4b3', 'd81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:27:05.868766+00', '2026-12-24 19:27:05.868766+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('01d7446b-17f9-42fe-9562-f1de179cef91', 'd81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:27:05.884778+00', '2026-12-24 19:27:05.884778+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('2acbfc02-01b0-40a6-bca0-f230b7308a1a', 'd81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:27:05.83903+00', '2026-12-24 19:27:05.899206+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('c2d532bd-c30d-4019-830d-b5cc2be7aeb4', 'd81e7102-72f9-45c2-b77a-7a63ca3b742d', '00000000-0000-4000-8000-000000000005', 2, '2026-12-24 19:27:05.855049+00', '2026-12-24 19:27:05.913756+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('59081d03-a3f6-4806-bf2c-b74c65acdfe0', '853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:27:06.088343+00', '2026-12-24 19:27:06.088343+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('040764a2-bb88-4db8-b1e2-044bbe80b4fc', '853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:27:06.097557+00', '2026-12-24 19:27:06.097557+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('757d7fa2-ab21-42b3-9d26-d9bed49654c4', '853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:27:06.108359+00', '2026-12-24 19:27:06.108359+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('01752bb3-74b9-4277-984c-dbbe5cd44a53', '853e9c5b-66ff-4d1b-bc74-a4f9ffcb5b8f', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:27:06.076917+00', '2026-12-24 19:27:06.122771+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('182a6fe4-7092-44e1-9018-1ff8018f3e67', '579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:27:06.202035+00', '2026-12-24 19:27:06.202035+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('3bef5c30-b10f-4073-88b1-fa96acaf0573', '579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:27:06.215291+00', '2026-12-24 19:27:06.215291+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('3dde7976-c0ff-4959-9e66-466d03452f3c', '579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:27:06.226568+00', '2026-12-24 19:27:06.226568+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('41b93acc-ba90-45d7-87ba-e792275551c0', '579b4dd0-c234-447d-96ad-bf16887d82b2', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:27:06.242356+00', '2026-12-24 19:27:06.242356+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- Data for Name: objects; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- PostgreSQL database dump complete
--



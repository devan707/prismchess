--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)


--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: -
--

INSERT INTO auth.users VALUES ('035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'owner@example.test', '{}', false, '2026-12-24 19:43:05.10465+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001', 'player1@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000002', 'player2@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000003', 'player3@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000004', 'player4@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000005', 'player5@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000006', 'player6@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000007', 'player7@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000008', 'player8@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000009', 'boss@prism.test', '{}', false, '2026-12-24 19:43:07.675196+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: admin_audit_log; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.admin_audit_log VALUES ('9b6af0dc-1dac-4efe-9500-04ea094040d2', '00000000-0000-4000-8000-000000000009', 'published_game.flags', 'published_game', 'd2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '{"is_featured": true}', '2026-12-24 19:43:11.502333+00') ON CONFLICT DO NOTHING;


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

INSERT INTO public.custom_pieces VALUES ('857e6610-988e-4dc0-bc1e-37bccb241041', '00000000-0000-4000-8000-000000000001', 'ferret-xzn9f', 'Ferret', 'Hops two squares in any straight line.', '{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}', 'public', 1, 0, '2026-12-24 19:43:11.096997+00', '2026-12-24 19:43:11.126775+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('43034b06-154d-481f-aafe-cd77ebd1877d', '00000000-0000-4000-8000-000000000002', 'comet-7mncn', 'Comet', 'Slides up to four squares on a diagonal.', '{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}', 'public', 2, 0, '2026-12-24 19:43:11.137174+00', '2026-12-24 19:43:11.171362+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('85410315-f4d5-41d1-8df0-bee05f9c1cfa', '00000000-0000-4000-8000-000000000003', 'lantern-nwbmu', 'Lantern', 'Steps one square any way.', '{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": -1, "dr": -1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": -1}, {"dc": -1, "dr": 0}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 1}]}}', 'public', 3, 0, '2026-12-24 19:43:11.181745+00', '2026-12-24 19:43:11.228047+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('3e42ab8e-ca0d-4fc8-b850-643ccc3a658a', '00000000-0000-4000-8000-000000000004', 'heron-a7moh', 'Heron', 'Leaps three forward or back, one to the side.', '{"id": "u:heron", "name": "Heron", "emoji": true, "glyph": "🦩", "movement": {"leaps": [{"dc": 1, "dr": 3}, {"dc": -1, "dr": 3}, {"dc": 1, "dr": -3}, {"dc": -1, "dr": -3}]}}', 'public', 3, 0, '2026-12-24 19:43:11.238239+00', '2026-12-24 19:43:11.283492+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: forum_topics; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_topics VALUES ('65665791-6882-46eb-9b18-e689be75167e', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🎨 Share Your Custom Games', 'Built something wild in the sandbox? Post it here!

Use the **Share** button on the play screen to attach your design — other players will be able to load it with one tap. The most interesting submissions may be promoted to the Featured Game spotlight.', 0, 0, '2026-12-24 19:43:05.264899+00', '2026-12-24 19:43:05.264899+00', '2026-12-24 19:43:05.264899+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('6da0a3b9-e21c-466c-a5d3-668363f0ad8c', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🔺 Welcome to Prism Chess', 'Welcome, challenger.

This is the community hub for Prism Chess. Use it to share variant designs, swap strategy, and report bugs.

A few starter threads:
• Featured Game — spotlighted variants chosen by the admins.
• Share Your Custom Games — post your sandbox creations and let others play them.

Have fun, and may your light split many ways.', 0, 0, '2026-12-24 19:43:05.263443+00', '2026-12-24 19:43:05.263443+00', '2026-12-24 19:43:05.297951+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('ae67329d-0f9d-41d0-9888-9e8dfc3f2671', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '⭐ Featured Game: Grand Menagerie', 'This month''s featured game is **Grand Menagerie** — a 12×12 showcase of every custom piece in Prism Chess. Juggernauts anchor the wings, shapeshifter pawns lead the charge, and dragons + archers add bite to the middle game.

Load it from the home screen and try it against the AI. Share your favorite moments below!

*As more players submit their own designs, we''ll cycle new ones into the spotlight.*', 0, 0, '2026-12-24 19:43:05.264459+00', '2026-12-24 19:43:05.264459+00', '2026-12-24 19:43:05.300133+00', NULL, NULL, true, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('8dde9641-e1b0-42ed-adf5-97e43ef53cdc', '00000000-0000-4000-8000-000000000009', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', 1, 0, '2026-12-24 19:43:12.676651+00', '2026-12-24 19:43:12.650616+00', '2026-12-24 19:43:12.676651+00', NULL, NULL, false, false, NULL, false, true, 'updates', '[]', 'update') ON CONFLICT DO NOTHING;


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.announcements VALUES ('5e6f2bc1-8801-44e8-9bc3-5dfe2bcdbe8d', 'We''re live — and you''re early.', 'Prism Chess just opened its doors. Custom pieces, custom variants, AI play, and friend challenges are all here today. Jump into the forum, share what you build, and help steer where this goes next.', NULL, NULL, 'welcome', true, true, NULL, '2026-12-24 19:43:06.500055+00', NULL, '2026-12-24 19:43:06.500055+00', '2026-12-24 19:43:06.500055+00', '[]', false) ON CONFLICT DO NOTHING;
INSERT INTO public.announcements VALUES ('ca75d59f-3051-4834-a853-2c88d71d8455', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', NULL, NULL, 'update', false, true, '8dde9641-e1b0-42ed-adf5-97e43ef53cdc', '2026-12-24 19:43:12.657437+00', '00000000-0000-4000-8000-000000000009', '2026-12-24 19:43:12.657437+00', '2026-12-24 19:43:12.657437+00', '[]', true) ON CONFLICT DO NOTHING;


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

INSERT INTO public.dm_threads VALUES ('fd3d100e-ffac-42a3-92f6-24a584d8c7d0', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:43:12.625496+00', '2026-12-24 19:43:12.611223+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: dm_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.dm_messages VALUES ('da2f618c-92ca-4b9c-bb40-6115bc15c992', 'fd3d100e-ffac-42a3-92f6-24a584d8c7d0', '00000000-0000-4000-8000-000000000002', 'Good game! Your move in The Menagerie.', '2026-12-24 19:43:12.625496+00', NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: email_subscribers; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_likes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_replies; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_replies VALUES ('1a9d5462-737e-4e76-aefd-91f734d56b64', '8dde9641-e1b0-42ed-adf5-97e43ef53cdc', '00000000-0000-4000-8000-000000000003', 'The Prism set looks great.', 0, '2026-12-24 19:43:12.676651+00', '2026-12-24 19:43:12.676651+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: friendships; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.friendships VALUES ('9a9790d5-002f-4b3f-90bc-f9eb4d53003b', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'pending', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:43:12.55428+00', '2026-12-24 19:43:12.55428+00') ON CONFLICT DO NOTHING;
INSERT INTO public.friendships VALUES ('6836d45c-64ce-4a2d-955b-f5139c5971dd', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'accepted', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:43:12.569038+00', '2026-12-24 19:43:12.597974+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: published_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.published_games VALUES ('294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000003', 'tiny-lanterns-1b5ts', 'Tiny Lanterns', 'A small board and a slow glow.', '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": 0, "dr": 1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}}]}', NULL, 3, 1, '2026-12-24 19:43:11.676726+00', '2026-12-24 19:43:11.730457+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('394857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000003', 'four-dragon-kings-9x2kd', 'The War of the Four Dragon Kings', 'A long name, and a very bright cover, to check that it can be read.', '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": 0, "dr": 1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}}]}', NULL, 3, 1, '2026-12-24 19:43:11.676726+00', '2026-12-24 19:43:11.730457+00', false, false, NULL, 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 40 21%22%3E%3Crect width=%2240%22 height=%2221%22 fill=%22white%22/%3E%3Ccircle cx=%2228%22 cy=%228%22 r=%226%22 fill=%22gold%22/%3E%3C/svg%3E') ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000002', 'comet-clash-sn9c3', 'Comet Clash', 'Bishops with a shorter fuse.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}]}', NULL, 4, 1, '2026-12-24 19:43:11.528266+00', '2026-12-24 19:43:11.596367+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('d2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000001', 'ferret-frenzy-p4rnq', 'Ferret Frenzy', 'Knights are gone. Ferrets hop in.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}]}', NULL, 5, 1, '2026-12-24 19:43:11.304654+00', '2026-12-24 19:43:11.495644+00', false, true, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('66ed8c4c-e673-4ff4-8f1f-bc781e8d9b08', '00000000-0000-4000-8000-000000000004', 'attack-show-n784c', 'Attack Show', 'Every attack animation in one place. Tap a piece in your back two rows, then a target.', '{"cols": 9, "rows": 9, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 8, "r": 0, "color": "w", "pieceId": "K"}, {"c": 8, "r": 8, "color": "b", "pieceId": "K"}, {"c": 0, "r": 0, "color": "w", "pieceId": "u:s-arrow"}, {"c": 0, "r": 1, "color": "w", "pieceId": "u:s-lightning"}, {"c": 0, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 0, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 0, "r": 8, "color": "b", "pieceId": "u:s-arrow"}, {"c": 0, "r": 7, "color": "b", "pieceId": "u:s-lightning"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:s-arrow-explosion"}, {"c": 1, "r": 1, "color": "w", "pieceId": "u:s-explosion"}, {"c": 1, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 1, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 1, "r": 8, "color": "b", "pieceId": "u:s-arrow-explosion"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:s-explosion"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:s-boulder"}, {"c": 2, "r": 1, "color": "w", "pieceId": "u:s-shark"}, {"c": 2, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 2, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 2, "r": 8, "color": "b", "pieceId": "u:s-boulder"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:s-shark"}, {"c": 3, "r": 0, "color": "w", "pieceId": "u:s-cannonball"}, {"c": 3, "r": 1, "color": "w", "pieceId": "u:s-fire"}, {"c": 3, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 3, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 3, "r": 8, "color": "b", "pieceId": "u:s-cannonball"}, {"c": 3, "r": 7, "color": "b", "pieceId": "u:s-fire"}, {"c": 4, "r": 0, "color": "w", "pieceId": "u:s-fireball"}, {"c": 4, "r": 1, "color": "w", "pieceId": "u:s-burst"}, {"c": 4, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 4, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 4, "r": 8, "color": "b", "pieceId": "u:s-fireball"}, {"c": 4, "r": 7, "color": "b", "pieceId": "u:s-burst"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:s-ice"}, {"c": 5, "r": 1, "color": "w", "pieceId": "u:c-chomp"}, {"c": 5, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 5, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 5, "r": 8, "color": "b", "pieceId": "u:s-ice"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:c-chomp"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:s-bolt"}, {"c": 6, "r": 1, "color": "w", "pieceId": "u:c-shark"}, {"c": 6, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 6, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 6, "r": 8, "color": "b", "pieceId": "u:s-bolt"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:c-shark"}, {"c": 7, "r": 0, "color": "w", "pieceId": "u:s-dagger"}, {"c": 7, "r": 1, "color": "w", "pieceId": "u:c-explosion"}, {"c": 7, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 7, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 7, "r": 8, "color": "b", "pieceId": "u:s-dagger"}, {"c": 7, "r": 7, "color": "b", "pieceId": "u:c-explosion"}], "customPieces": [{"fx": {"shot": "arrow"}, "id": "u:s-arrow", "name": "Arrow", "emoji": true, "glyph": "🏹", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "arrow-explosion"}, "id": "u:s-arrow-explosion", "name": "Exploding arrow", "emoji": true, "glyph": "🎇", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "boulder"}, "id": "u:s-boulder", "name": "Boulder", "emoji": true, "glyph": "🪨", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "cannonball"}, "id": "u:s-cannonball", "name": "Cannonball", "emoji": true, "glyph": "💣", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "fireball"}, "id": "u:s-fireball", "name": "Fireball", "emoji": true, "glyph": "🔥", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "ice"}, "id": "u:s-ice", "name": "Ice shard", "emoji": true, "glyph": "🧊", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "bolt"}, "id": "u:s-bolt", "name": "Magic bolt", "emoji": true, "glyph": "🔮", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "dagger"}, "id": "u:s-dagger", "name": "Dagger", "emoji": true, "glyph": "🗡️", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "lightning"}, "id": "u:s-lightning", "name": "Lightning", "emoji": true, "glyph": "⚡", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "explosion"}, "id": "u:s-explosion", "name": "Explosion", "emoji": true, "glyph": "💥", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "shark"}, "id": "u:s-shark", "name": "Shark", "emoji": true, "glyph": "🦈", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "fire"}, "id": "u:s-fire", "name": "Fire breath", "emoji": true, "glyph": "🐲", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "burst"}, "id": "u:s-burst", "name": "Magic burst", "emoji": true, "glyph": "✨", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"capture": "chomp"}, "id": "u:c-chomp", "name": "Chomper", "emoji": true, "glyph": "🐸", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -4}]}, "facesForward": true}, {"fx": {"capture": "shark"}, "id": "u:c-shark", "name": "Diver", "emoji": true, "glyph": "🐬", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -4}]}, "facesForward": true}, {"fx": {"capture": "explosion"}, "id": "u:c-explosion", "name": "Crasher", "emoji": true, "glyph": "☄️", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -4}]}, "facesForward": true}, {"id": "u:s-target", "name": "Target", "emoji": true, "glyph": "🎯", "movement": {"leaps": [{"dc": 0, "dr": 1}]}}]}', NULL, 2, 1, '2026-12-24 19:43:11.803548+00', '2026-12-24 19:43:11.842656+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: game_comments; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_comments VALUES ('52c964df-ee12-4350-9944-4ae6f743691f', 'd2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', NULL, '00000000-0000-4000-8000-000000000005', 'Great fun on a phone.', '2026-12-24 19:43:11.380876+00', '2026-12-24 19:43:11.380876+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('b91e777a-290c-4faa-b7c9-7b4b776b16a1', '0eab256d-d830-497d-89c4-a2fecdca160e', NULL, '00000000-0000-4000-8000-000000000006', 'Lost twice, loved it.', '2026-12-24 19:43:11.596367+00', '2026-12-24 19:43:11.596367+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('be0d8474-f6b9-46b1-9d77-6a0529fd6fa8', '294857a3-2f5a-4ec1-9917-2d4edec7933f', NULL, '00000000-0000-4000-8000-000000000007', 'Short and mean. More please!', '2026-12-24 19:43:11.730457+00', '2026-12-24 19:43:11.730457+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('e719dc51-9ca6-4541-bfe1-68f7077507fd', '66ed8c4c-e673-4ff4-8f1f-bc781e8d9b08', NULL, '00000000-0000-4000-8000-000000000008', 'The shark got me.', '2026-12-24 19:43:11.842656+00', '2026-12-24 19:43:11.842656+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: game_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_likes VALUES ('d2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000004', '2026-12-24 19:43:11.32062+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:43:11.333391+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:43:11.34486+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:43:11.358987+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:43:11.370287+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:43:11.546858+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:43:11.559182+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:43:11.572115+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:43:11.585315+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:43:11.691967+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:43:11.704193+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:43:11.717652+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('66ed8c4c-e673-4ff4-8f1f-bc781e8d9b08', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:43:11.817686+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('66ed8c4c-e673-4ff4-8f1f-bc781e8d9b08', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:43:11.832712+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: matches; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.matches VALUES ('bc284d33-4d23-4841-b8f1-708025e51c67', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {"X": 2}, "w": {"X": 2}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "A"}, {"c": 1, "r": 0, "color": "w", "pieceId": "D"}, {"c": 2, "r": 0, "color": "w", "pieceId": "W"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Z"}, {"c": 4, "r": 0, "color": "w", "pieceId": "G"}, {"c": 5, "r": 0, "color": "w", "pieceId": "W"}, {"c": 6, "r": 0, "color": "w", "pieceId": "D"}, {"c": 7, "r": 0, "color": "w", "pieceId": "A"}, {"c": 0, "r": 7, "color": "b", "pieceId": "A"}, {"c": 1, "r": 7, "color": "b", "pieceId": "D"}, {"c": 2, "r": 7, "color": "b", "pieceId": "W"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Z"}, {"c": 4, "r": 7, "color": "b", "pieceId": "L"}, {"c": 5, "r": 7, "color": "b", "pieceId": "W"}, {"c": 6, "r": 7, "color": "b", "pieceId": "D"}, {"c": 7, "r": 7, "color": "b", "pieceId": "A"}, {"c": 0, "r": 1, "color": "w", "pieceId": "S"}, {"c": 0, "r": 6, "color": "b", "pieceId": "S"}, {"c": 1, "r": 1, "color": "w", "pieceId": "S"}, {"c": 1, "r": 6, "color": "b", "pieceId": "S"}, {"c": 2, "r": 1, "color": "w", "pieceId": "S"}, {"c": 2, "r": 6, "color": "b", "pieceId": "S"}, {"c": 3, "r": 1, "color": "w", "pieceId": "S"}, {"c": 3, "r": 6, "color": "b", "pieceId": "S"}, {"c": 4, "r": 1, "color": "w", "pieceId": "S"}, {"c": 4, "r": 6, "color": "b", "pieceId": "S"}, {"c": 5, "r": 1, "color": "w", "pieceId": "S"}, {"c": 5, "r": 6, "color": "b", "pieceId": "S"}, {"c": 6, "r": 1, "color": "w", "pieceId": "S"}, {"c": 6, "r": 6, "color": "b", "pieceId": "S"}, {"c": 7, "r": 1, "color": "w", "pieceId": "S"}, {"c": 7, "r": 6, "color": "b", "pieceId": "S"}], "customPieces": []}', 'The Menagerie', '3day', 'active', 'link', 'w', 'w', 259200000, 259200000, '2026-12-24 19:43:12.506+00', NULL, NULL, false, 'EcdWsauqNmbSyU3N', '2026-12-24 19:43:12.261763+00', '2026-12-24 19:43:12.279+00', NULL, '2026-12-24 19:43:12.515127+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('41d15f58-92a0-4c55-b303-504cc70a6d8a', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599949, 599945, '2026-12-24 19:43:12.062+00', 'b', 'checkmate', false, 'cLBe0sBILmwtRK5V', '2026-12-24 19:43:11.891923+00', '2026-12-24 19:43:11.915+00', '2026-12-24 19:43:12.062+00', '2026-12-24 19:43:12.069476+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('9a1884d7-76c4-4adf-9c57-79d0972c74a1', '00000000-0000-4000-8000-000000000004', NULL, '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Mini', '3day', 'open', 'public', 'w', 'w', 259200000, 259200000, NULL, NULL, NULL, false, 'tkCrsoq4co3tm2wQ', '2026-12-24 19:43:12.527197+00', NULL, NULL, '2026-12-24 19:43:12.527197+00', '2026-12-27 19:43:12.525+00', false, false) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('a1ca5e0c-9a22-4fe8-92a5-aa1c0da4e3ba', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599955, 599948, '2026-12-24 19:43:12.233+00', 'b', 'checkmate', false, 'sr-nupajOvpl8rpA', '2026-12-24 19:43:12.083048+00', '2026-12-24 19:43:12.102+00', '2026-12-24 19:43:12.233+00', '2026-12-24 19:43:12.241858+00', NULL, true, true) ON CONFLICT DO NOTHING;


--
-- Data for Name: match_chat_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_events; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_moves; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.match_moves VALUES ('6ba5411e-c306-4bd0-b4b2-6b7d38dce89c', '41d15f58-92a0-4c55-b303-504cc70a6d8a', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599977, '2026-12-24 19:43:11.981926+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('bf3901bb-39af-4a5f-9fae-2c5c81ee0f6e', '41d15f58-92a0-4c55-b303-504cc70a6d8a', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599972, '2026-12-24 19:43:12.009697+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('ffd878ee-ec88-4c70-85bb-d5af3c7977a7', '41d15f58-92a0-4c55-b303-504cc70a6d8a', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599949, '2026-12-24 19:43:12.039662+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('48c7d28d-0490-4d51-af36-805b1b841f4b', '41d15f58-92a0-4c55-b303-504cc70a6d8a', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599945, '2026-12-24 19:43:12.064412+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('c9b2057e-6d00-49db-9406-55bba0ccbe08', 'a1ca5e0c-9a22-4fe8-92a5-aa1c0da4e3ba', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599980, '2026-12-24 19:43:12.160476+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('773ba0fd-8d3c-47cf-9612-58e6ddeb18bf', 'a1ca5e0c-9a22-4fe8-92a5-aa1c0da4e3ba', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599971, '2026-12-24 19:43:12.189112+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('31228b9e-9482-49ae-aa92-df238930d610', 'a1ca5e0c-9a22-4fe8-92a5-aa1c0da4e3ba', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599955, '2026-12-24 19:43:12.212766+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('77e62a8f-c83a-4db5-914d-f92a7767296a', 'a1ca5e0c-9a22-4fe8-92a5-aa1c0da4e3ba', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599948, '2026-12-24 19:43:12.235702+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('0416b773-a461-4fb9-8c79-64621b6abf8e', 'bc284d33-4d23-4841-b8f1-708025e51c67', 0, '{"to": {"c": 0, "r": 2}, "from": {"c": 0, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:43:12.329114+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('bdba65f0-8aad-414a-9fe7-7c526163f82f', 'bc284d33-4d23-4841-b8f1-708025e51c67', 1, '{"to": {"c": 0, "r": 5}, "from": {"c": 0, "r": 6}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:43:12.366169+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('37c8c4ae-b4f1-49e2-b077-3a7cdd64f75d', 'bc284d33-4d23-4841-b8f1-708025e51c67', 2, '{"to": {"c": 1, "r": 2}, "from": {"c": 1, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:43:12.403173+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('c248c080-9902-427d-b158-06036682f685', 'bc284d33-4d23-4841-b8f1-708025e51c67', 3, '{"to": {"c": 0, "r": 4}, "from": {"c": 0, "r": 5}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:43:12.440435+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('b06731ed-bd18-4872-94e3-42d0a6eb3bda', 'bc284d33-4d23-4841-b8f1-708025e51c67', 4, '{"to": {"c": 2, "r": 2}, "from": {"c": 2, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:43:12.47799+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('6361bb03-c12f-4087-9629-efcda94bd619', 'bc284d33-4d23-4841-b8f1-708025e51c67', 5, '{"to": {"c": 0, "r": 3}, "from": {"c": 0, "r": 4}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:43:12.510937+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.notifications VALUES ('6aa63299-e038-4e9b-8635-ea1785c27174', '00000000-0000-4000-8000-000000000001', 'variant_promoted', 'Your variant "Ferret Frenzy" is now a signature variant!', 'An admin promoted your variant into the signature collection. Players can now discover it on the home page.', '/g/ferret-frenzy-p4rnq', '{"target_id": "d2c64e85-fed7-4f6a-99c2-5c5ccf10b13a", "target_name": "Ferret Frenzy", "target_slug": "ferret-frenzy-p4rnq", "target_type": "variant"}', NULL, '2026-12-24 19:43:11.510256+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('f3fa24f1-b47a-45ba-8282-40d8b8b864be', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', 'Tap to start "Classic Chess".', '/multiplayer/41d15f58-92a0-4c55-b303-504cc70a6d8a', '{}', NULL, '2026-12-24 19:43:11.922712+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('a449560f-95fa-4150-92f0-0eb7d4ea3247', '00000000-0000-4000-8000-000000000003', 'match_joined', 'Test Player joined your game', 'Tap to start "Classic Chess".', '/multiplayer/a1ca5e0c-9a22-4fe8-92a5-aa1c0da4e3ba', '{}', NULL, '2026-12-24 19:43:12.108366+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('253a6bdf-803b-46bd-9187-7a0d515cd705', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', '"The Menagerie" has started.', '/multiplayer/bc284d33-4d23-4841-b8f1-708025e51c67', '{}', NULL, '2026-12-24 19:43:12.286238+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('05fd3a25-7606-4ed4-8bb1-01c7b53296c1', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:43:12.718679+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('0eed9e42-077a-4e39-85c5-2bf659712cef', '00000000-0000-4000-8000-000000000009', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:43:12.718679+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: piece_ability_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: piece_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.piece_likes VALUES ('857e6610-988e-4dc0-bc1e-37bccb241041', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:43:11.126775+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('43034b06-154d-481f-aafe-cd77ebd1877d', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:43:11.160891+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('43034b06-154d-481f-aafe-cd77ebd1877d', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:43:11.171362+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('85410315-f4d5-41d1-8df0-bee05f9c1cfa', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:43:11.207108+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('85410315-f4d5-41d1-8df0-bee05f9c1cfa', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:43:11.216593+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('85410315-f4d5-41d1-8df0-bee05f9c1cfa', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:43:11.228047+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('3e42ab8e-ca0d-4fc8-b850-643ccc3a658a', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:43:11.263217+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('3e42ab8e-ca0d-4fc8-b850-643ccc3a658a', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:43:11.27477+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('3e42ab8e-ca0d-4fc8-b850-643ccc3a658a', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:43:11.283492+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: play_notice_log; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profile_favorites; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000001', 'test_player', 'Test Player', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000002', 'mossy_rook', 'Mossy Rook', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000003', 'penny_forks', 'Penny Forks', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000004', 'quiet_otter', 'Quiet Otter', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000005', 'sir_blunder', 'Sir Blunder', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000006', 'nightowl64', 'Night Owl', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000007', 'gambit_gus', 'Gambit Gus', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000008', 'zugzwanda', 'Zugzwanda', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000009', 'test_boss', 'Test Boss', '2026-12-24 19:43:07.675196+00', '2026-12-24 19:43:07.683501+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:43:07.683501+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:43:07.683501+00', false, NULL, false, true, '2026-12-24 19:43:07.683501+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: push_subscriptions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: rate_limits; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.rate_limits VALUES ('support:648526b7a08ba46726be5d22ad2528e6', '2026-12-24 19:43:12.689165+00', 1) ON CONFLICT DO NOTHING;
INSERT INTO public.rate_limits VALUES ('support:all', '2026-12-24 19:43:12.695372+00', 1) ON CONFLICT DO NOTHING;


--
-- Data for Name: ratings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solo_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.solo_games VALUES ('96e2967c-a064-4248-ac30-37f72656e031', '00000000-0000-4000-8000-000000000001', '5x5', '{"cols": 5, "rows": 5, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "N"}, {"c": 0, "r": 4, "color": "b", "pieceId": "N"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 4, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 4, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "N"}, {"c": 3, "r": 4, "color": "b", "pieceId": "N"}, {"c": 4, "r": 0, "color": "w", "pieceId": "N"}, {"c": 4, "r": 4, "color": "b", "pieceId": "N"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 3, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 3, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 3, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 3, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 3, "color": "b", "pieceId": "P"}], "customPieces": []}', 'easy', 'w', 'w', 'resign', '[{"to": {"c": 1, "r": 2}, "from": {"c": 0, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 2}, "from": {"c": 2, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 4, "r": 2}, "from": {"c": 3, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 1}, "from": {"c": 1, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 3, "r": 0}, "from": {"c": 2, "r": 0}, "piece": {"id": "K", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 1}, "from": {"c": 0, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}]', 8, '2026-12-24 19:43:12.544599+00', '2026-12-24 19:43:12.544599+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: support_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.support_messages VALUES ('845c932f-aef9-4594-a2a5-f618cd93b4a6', '00000000-0000-4000-8000-000000000006', 'idea', 'Could we have a longer clock?', NULL, 'open', '2026-12-24 19:43:12.703101+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: topic_suggestions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.user_roles VALUES ('04ffa169-4c2e-4a56-a82e-48b7c0ebdb7d', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'admin', '2026-12-24 19:43:05.252085+00') ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles VALUES ('f2140119-f3a0-47ab-ab53-3dc0101a48f2', '00000000-0000-4000-8000-000000000009', 'admin', '2026-12-24 19:43:07.684552+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: variant_plays; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.variant_plays VALUES ('34149420-af62-475e-ba37-01a67cd6588f', 'd2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:43:11.429604+00', '2026-12-24 19:43:11.429604+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('82dee0ef-9766-4640-b01e-a8c824e738ea', 'd2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:43:11.443438+00', '2026-12-24 19:43:11.443438+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('5717282f-5533-4976-9f77-0c5f9d2386bb', 'd2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:43:11.397326+00', '2026-12-24 19:43:11.457465+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('4e0bbd70-8e41-4a0b-9971-8fc55aa3b14c', 'd2c64e85-fed7-4f6a-99c2-5c5ccf10b13a', '00000000-0000-4000-8000-000000000005', 2, '2026-12-24 19:43:11.412073+00', '2026-12-24 19:43:11.474243+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('6da94e83-f253-4ceb-b39d-e01be3447844', '0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:43:11.622705+00', '2026-12-24 19:43:11.622705+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('88dcb154-3c58-4078-bb66-2e5d92271c63', '0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:43:11.634352+00', '2026-12-24 19:43:11.634352+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('f5382a85-42d5-490d-9a67-cefa54619452', '0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:43:11.646772+00', '2026-12-24 19:43:11.646772+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('3452620a-cadc-4fd0-a01e-ee72c25cc6ba', '0eab256d-d830-497d-89c4-a2fecdca160e', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:43:11.609469+00', '2026-12-24 19:43:11.662654+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('85855edb-0dbb-4a47-b952-b8637ea7a16e', '294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:43:11.746473+00', '2026-12-24 19:43:11.746473+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('01bb3abf-e76a-4cdf-90eb-94ddea83c0e7', '294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:43:11.760294+00', '2026-12-24 19:43:11.760294+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('bda59878-98c2-41b2-adfe-17dd157257f0', '294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:43:11.776148+00', '2026-12-24 19:43:11.776148+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('7aaf54f1-6646-4da6-8841-83849feb6687', '294857a3-2f5a-4ec1-9917-2d4edec7933f', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:43:11.789286+00', '2026-12-24 19:43:11.789286+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('a5b72b0a-394c-40d9-a525-f503e52a8b79', '66ed8c4c-e673-4ff4-8f1f-bc781e8d9b08', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:43:11.854643+00', '2026-12-24 19:43:11.854643+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('74f2dfb8-b0db-4819-8da6-1557c4690f42', '66ed8c4c-e673-4ff4-8f1f-bc781e8d9b08', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:43:11.867749+00', '2026-12-24 19:43:11.867749+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('3a1c82e1-50f0-48d9-9ca4-01eae195e43c', '66ed8c4c-e673-4ff4-8f1f-bc781e8d9b08', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:43:11.880526+00', '2026-12-24 19:43:11.880526+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- Data for Name: objects; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- PostgreSQL database dump complete
--



-- Castle Siege, copied from the public game so its Trebuchets can be tried here.
INSERT INTO public.published_games(author_id, slug, name, description, design) VALUES ('00000000-0000-4000-8000-000000000009','castle-siege-jqopj','Castle Siege','Storm the gates on an expanded battlefield where standard pieces meet the might of heavy artillery. Use Trebuchets and Archers to breach the defenses and claim the crown in this epic 10x10 conquest.','{"rows":10,"cols":10,"customPieces":[{"builtinCustom":false,"description":"Long range attacks","emoji":true,"glyph":"☄️","name":"Trebuchet","options":[{"condition":"none","kind":"move-only","steps":[{"captures":true,"direction":{"dir":"any-orth","kind":"absolute"},"distance":1,"jumps":false}]}],"pointsOverride":8,"id":"u:9zx7yq","rangedCapture":{"spec":{"leaps":[{"dc":0,"dr":-5}]},"timing":"replace"}},{"builtinCustom":false,"description":"Long range attacks","emoji":true,"glyph":"☄️","name":"Trebuchet","options":[{"condition":"none","kind":"move-only","steps":[{"captures":true,"direction":{"dir":"any-orth","kind":"absolute"},"distance":1,"jumps":false}]}],"pointsOverride":8,"id":"u:4yazww","__rangedSource":{"enabled":true,"options":[{"direction":"any-orth","maxDistance":6,"minDistance":4}],"timing":"replace"},"rangedCapture":{"spec":{"leaps":[{"dc":0,"dr":4},{"dc":0,"dr":5},{"dc":0,"dr":6},{"dc":4,"dr":0},{"dc":5,"dr":0},{"dc":6,"dr":0},{"dc":0,"dr":-4},{"dc":0,"dr":-5},{"dc":0,"dr":-6},{"dc":-4,"dr":0},{"dc":-5,"dr":0},{"dc":-6,"dr":0}]},"timing":"replace"}}],"placements":[{"c":0,"color":"w","pieceId":"R","r":0},{"c":0,"color":"b","pieceId":"R","r":9},{"c":1,"color":"w","pieceId":"u:4yazww","r":0},{"c":1,"color":"b","pieceId":"u:4yazww","r":9},{"c":2,"color":"w","pieceId":"N","r":0},{"c":2,"color":"b","pieceId":"N","r":9},{"c":3,"color":"w","pieceId":"A","r":0},{"c":3,"color":"b","pieceId":"A","r":9},{"c":4,"color":"w","pieceId":"Q","r":0},{"c":4,"color":"b","pieceId":"Q","r":9},{"c":5,"color":"w","pieceId":"K","r":0},{"c":5,"color":"b","pieceId":"K","r":9},{"c":6,"color":"w","pieceId":"A","r":0},{"c":6,"color":"b","pieceId":"A","r":9},{"c":7,"color":"w","pieceId":"N","r":0},{"c":7,"color":"b","pieceId":"N","r":9},{"c":8,"color":"w","pieceId":"u:4yazww","r":0},{"c":8,"color":"b","pieceId":"u:4yazww","r":9},{"c":9,"color":"w","pieceId":"R","r":0},{"c":9,"color":"b","pieceId":"R","r":9},{"c":0,"color":"w","pieceId":"P","r":1},{"c":0,"color":"b","pieceId":"P","r":8},{"c":1,"color":"w","pieceId":"P","r":1},{"c":1,"color":"b","pieceId":"P","r":8},{"c":2,"color":"w","pieceId":"P","r":1},{"c":2,"color":"b","pieceId":"P","r":8},{"c":3,"color":"w","pieceId":"P","r":1},{"c":3,"color":"b","pieceId":"P","r":8},{"c":4,"color":"w","pieceId":"P","r":1},{"c":4,"color":"b","pieceId":"P","r":8},{"c":5,"color":"w","pieceId":"P","r":1},{"c":5,"color":"b","pieceId":"P","r":8},{"c":6,"color":"w","pieceId":"P","r":1},{"c":6,"color":"b","pieceId":"P","r":8},{"c":7,"color":"w","pieceId":"P","r":1},{"c":7,"color":"b","pieceId":"P","r":8},{"c":8,"color":"w","pieceId":"P","r":1},{"c":8,"color":"b","pieceId":"P","r":8},{"c":9,"color":"w","pieceId":"P","r":1},{"c":9,"color":"b","pieceId":"P","r":8},{"c":0,"color":"w","pieceId":"J","r":2},{"c":0,"color":"b","pieceId":"J","r":7},{"c":1,"color":"w","pieceId":"J","r":2},{"c":1,"color":"b","pieceId":"J","r":7},{"c":4,"color":"w","pieceId":"J","r":2},{"c":4,"color":"b","pieceId":"J","r":7},{"c":5,"color":"w","pieceId":"J","r":2},{"c":5,"color":"b","pieceId":"J","r":7},{"c":8,"color":"w","pieceId":"J","r":2},{"c":8,"color":"b","pieceId":"J","r":7},{"c":9,"color":"w","pieceId":"J","r":2},{"c":9,"color":"b","pieceId":"J","r":7}],"reserves":{"w":{"X":3},"b":{}}}'::jsonb);

-- Penny joined before the new terms, so the one-time notice can be seen here.
UPDATE public.profiles SET tos_version = '2026-06-19', privacy_version = '2026-06-19' WHERE id = '00000000-0000-4000-8000-000000000003';

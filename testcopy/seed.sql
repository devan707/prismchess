--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)


--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: -
--

INSERT INTO auth.users VALUES ('035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'owner@example.test', '{}', '2026-12-24 19:12:51.253231+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001', 'player1@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000002', 'player2@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000003', 'player3@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000004', 'player4@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000005', 'player5@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000006', 'player6@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000007', 'player7@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000008', 'player8@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000009', 'boss@prism.test', '{}', '2026-12-24 19:12:53.696487+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: admin_audit_log; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.admin_audit_log VALUES ('9043fa92-a9e5-454d-9f4a-8261cc180f3b', '00000000-0000-4000-8000-000000000009', 'published_game.flags', 'published_game', '81e1bf63-fcf1-4784-b5a2-e61b389977be', '{"is_featured": true}', '2026-12-24 19:12:57.811057+00') ON CONFLICT DO NOTHING;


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

INSERT INTO public.custom_pieces VALUES ('08a5045f-e0bf-4333-891b-96704fcbeef5', '00000000-0000-4000-8000-000000000001', 'ferret-zehsn', 'Ferret', 'Hops two squares in any straight line.', '{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}', 'public', 1, 0, '2026-12-24 19:12:57.323881+00', '2026-12-24 19:12:57.356032+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('8089575c-944b-4054-9762-485a3a801321', '00000000-0000-4000-8000-000000000002', 'comet-ya39a', 'Comet', 'Slides up to four squares on a diagonal.', '{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}', 'public', 2, 0, '2026-12-24 19:12:57.370797+00', '2026-12-24 19:12:57.414543+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('f032bb09-3a1c-4aaa-bcca-419ea3ad15b7', '00000000-0000-4000-8000-000000000003', 'lantern-kxt7o', 'Lantern', 'Steps one square any way.', '{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": -1, "dr": -1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": -1}, {"dc": -1, "dr": 0}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 1}]}}', 'public', 3, 0, '2026-12-24 19:12:57.428319+00', '2026-12-24 19:12:57.484991+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('f87fbaf3-251d-4360-86f0-c650367ba1a7', '00000000-0000-4000-8000-000000000004', 'heron-tq1ra', 'Heron', 'Leaps three forward or back, one to the side.', '{"id": "u:heron", "name": "Heron", "emoji": true, "glyph": "🦩", "movement": {"leaps": [{"dc": 1, "dr": 3}, {"dc": -1, "dr": 3}, {"dc": 1, "dr": -3}, {"dc": -1, "dr": -3}]}}', 'public', 3, 0, '2026-12-24 19:12:57.496616+00', '2026-12-24 19:12:57.550223+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: forum_topics; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_topics VALUES ('35238bbd-1266-463c-ade4-99228035a743', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🎨 Share Your Custom Games', 'Built something wild in the sandbox? Post it here!

Use the **Share** button on the play screen to attach your design — other players will be able to load it with one tap. The most interesting submissions may be promoted to the Featured Game spotlight.', 0, 0, '2026-12-24 19:12:51.456864+00', '2026-12-24 19:12:51.456864+00', '2026-12-24 19:12:51.456864+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('780c86f9-0354-4811-bbb6-3c0ba0643d79', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🔺 Welcome to Prism Chess', 'Welcome, challenger.

This is the community hub for Prism Chess. Use it to share variant designs, swap strategy, and report bugs.

A few starter threads:
• Featured Game — spotlighted variants chosen by the admins.
• Share Your Custom Games — post your sandbox creations and let others play them.

Have fun, and may your light split many ways.', 0, 0, '2026-12-24 19:12:51.452726+00', '2026-12-24 19:12:51.452726+00', '2026-12-24 19:12:51.493529+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('6ed8ff2c-19c0-4ad8-901c-fd1545735adb', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '⭐ Featured Game: Grand Menagerie', 'This month''s featured game is **Grand Menagerie** — a 12×12 showcase of every custom piece in Prism Chess. Juggernauts anchor the wings, shapeshifter pawns lead the charge, and dragons + archers add bite to the middle game.

Load it from the home screen and try it against the AI. Share your favorite moments below!

*As more players submit their own designs, we''ll cycle new ones into the spotlight.*', 0, 0, '2026-12-24 19:12:51.455528+00', '2026-12-24 19:12:51.455528+00', '2026-12-24 19:12:51.496133+00', NULL, NULL, true, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('8ff2caa1-7af9-4480-b20c-a223beab7115', '00000000-0000-4000-8000-000000000009', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', 1, 0, '2026-12-24 19:12:59.054352+00', '2026-12-24 19:12:59.023666+00', '2026-12-24 19:12:59.054352+00', NULL, NULL, false, false, NULL, false, true, 'updates', '[]', 'update') ON CONFLICT DO NOTHING;


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.announcements VALUES ('b49ff65c-13f0-4fd9-970f-d8199b559b7f', 'We''re live — and you''re early.', 'Prism Chess just opened its doors. Custom pieces, custom variants, AI play, and friend challenges are all here today. Jump into the forum, share what you build, and help steer where this goes next.', NULL, NULL, 'welcome', true, true, NULL, '2026-12-24 19:12:52.868009+00', NULL, '2026-12-24 19:12:52.868009+00', '2026-12-24 19:12:52.868009+00', '[]', false) ON CONFLICT DO NOTHING;
INSERT INTO public.announcements VALUES ('a72ca632-e3dd-421d-9e7f-10e12d5d87cf', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', NULL, NULL, 'update', false, true, '8ff2caa1-7af9-4480-b20c-a223beab7115', '2026-12-24 19:12:59.030632+00', '00000000-0000-4000-8000-000000000009', '2026-12-24 19:12:59.030632+00', '2026-12-24 19:12:59.030632+00', '[]', true) ON CONFLICT DO NOTHING;


--
-- Data for Name: announcement_reads; Type: TABLE DATA; Schema: public; Owner: -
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

INSERT INTO public.dm_threads VALUES ('254783e7-17fe-4efe-8f8c-f4d31584cb11', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:12:58.994491+00', '2026-12-24 19:12:58.978612+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: dm_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.dm_messages VALUES ('e3375d7c-ce38-4a0e-b8ec-173e08cc389a', '254783e7-17fe-4efe-8f8c-f4d31584cb11', '00000000-0000-4000-8000-000000000002', 'Good game! Your move in The Menagerie.', '2026-12-24 19:12:58.994491+00', NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: email_subscribers; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_likes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_replies; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_replies VALUES ('d3ce919a-569c-4850-aa73-21c9a6b16703', '8ff2caa1-7af9-4480-b20c-a223beab7115', '00000000-0000-4000-8000-000000000003', 'The Prism set looks great.', 0, '2026-12-24 19:12:59.054352+00', '2026-12-24 19:12:59.054352+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: friendships; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.friendships VALUES ('5e48bef1-a59e-4a08-8c2e-0e3f71fc5d6d', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'pending', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:12:58.907852+00', '2026-12-24 19:12:58.907852+00') ON CONFLICT DO NOTHING;
INSERT INTO public.friendships VALUES ('41b98062-a68a-4e99-aec0-2f0b8701191b', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'accepted', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:12:58.925376+00', '2026-12-24 19:12:58.96319+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: published_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.published_games VALUES ('e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000003', 'tiny-lanterns-iee5s', 'Tiny Lanterns', 'A small board and a slow glow.', '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": 0, "dr": 1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}}]}', NULL, 3, 1, '2026-12-24 19:12:58.004435+00', '2026-12-24 19:12:58.062823+00', false, false, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000002', 'comet-clash-mo44z', 'Comet Clash', 'Bishops with a shorter fuse.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}]}', NULL, 4, 1, '2026-12-24 19:12:57.834798+00', '2026-12-24 19:12:57.908832+00', false, false, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000001', 'ferret-frenzy-89mjh', 'Ferret Frenzy', 'Knights are gone. Ferrets hop in.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}]}', NULL, 5, 1, '2026-12-24 19:12:57.576157+00', '2026-12-24 19:12:57.803636+00', false, true, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: game_comments; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_comments VALUES ('97db94de-ae48-42b5-a139-76cdf0095b0c', '81e1bf63-fcf1-4784-b5a2-e61b389977be', NULL, '00000000-0000-4000-8000-000000000005', 'Great fun on a phone.', '2026-12-24 19:12:57.669589+00', '2026-12-24 19:12:57.669589+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('061d2558-8ed7-4fa1-9e43-bc32d5faeb7f', '9e94b660-2d7e-4488-8fbe-824fb7f88e43', NULL, '00000000-0000-4000-8000-000000000006', 'Lost twice, loved it.', '2026-12-24 19:12:57.908832+00', '2026-12-24 19:12:57.908832+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('4339b7f6-f462-4061-bd00-1bc06bea474a', 'e0f6442c-71ea-4f45-997b-5ca8f068103d', NULL, '00000000-0000-4000-8000-000000000007', 'Short and mean. More please!', '2026-12-24 19:12:58.062823+00', '2026-12-24 19:12:58.062823+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: game_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_likes VALUES ('81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000004', '2026-12-24 19:12:57.592758+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:12:57.608211+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:12:57.62482+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:12:57.642972+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:12:57.65753+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:12:57.852868+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:12:57.867222+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:12:57.880731+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:12:57.895957+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:12:58.023306+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:12:58.037745+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:12:58.051858+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: matches; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.matches VALUES ('9d339e0b-b841-4b50-8bf6-0fd7709ccfac', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {"X": 2}, "w": {"X": 2}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "A"}, {"c": 1, "r": 0, "color": "w", "pieceId": "D"}, {"c": 2, "r": 0, "color": "w", "pieceId": "W"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Z"}, {"c": 4, "r": 0, "color": "w", "pieceId": "G"}, {"c": 5, "r": 0, "color": "w", "pieceId": "W"}, {"c": 6, "r": 0, "color": "w", "pieceId": "D"}, {"c": 7, "r": 0, "color": "w", "pieceId": "A"}, {"c": 0, "r": 7, "color": "b", "pieceId": "A"}, {"c": 1, "r": 7, "color": "b", "pieceId": "D"}, {"c": 2, "r": 7, "color": "b", "pieceId": "W"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Z"}, {"c": 4, "r": 7, "color": "b", "pieceId": "L"}, {"c": 5, "r": 7, "color": "b", "pieceId": "W"}, {"c": 6, "r": 7, "color": "b", "pieceId": "D"}, {"c": 7, "r": 7, "color": "b", "pieceId": "A"}, {"c": 0, "r": 1, "color": "w", "pieceId": "S"}, {"c": 0, "r": 6, "color": "b", "pieceId": "S"}, {"c": 1, "r": 1, "color": "w", "pieceId": "S"}, {"c": 1, "r": 6, "color": "b", "pieceId": "S"}, {"c": 2, "r": 1, "color": "w", "pieceId": "S"}, {"c": 2, "r": 6, "color": "b", "pieceId": "S"}, {"c": 3, "r": 1, "color": "w", "pieceId": "S"}, {"c": 3, "r": 6, "color": "b", "pieceId": "S"}, {"c": 4, "r": 1, "color": "w", "pieceId": "S"}, {"c": 4, "r": 6, "color": "b", "pieceId": "S"}, {"c": 5, "r": 1, "color": "w", "pieceId": "S"}, {"c": 5, "r": 6, "color": "b", "pieceId": "S"}, {"c": 6, "r": 1, "color": "w", "pieceId": "S"}, {"c": 6, "r": 6, "color": "b", "pieceId": "S"}, {"c": 7, "r": 1, "color": "w", "pieceId": "S"}, {"c": 7, "r": 6, "color": "b", "pieceId": "S"}], "customPieces": []}', 'The Menagerie', '3day', 'active', 'link', 'w', 'w', 259200000, 259200000, '2026-12-24 19:12:58.844+00', NULL, NULL, false, 'e21e4c64ab44ccd3cbecc9bc', '2026-12-24 19:12:58.546843+00', '2026-12-24 19:12:58.561+00', NULL, '2026-12-24 19:12:58.865555+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('0b646214-1786-4afc-a00d-f189960b816f', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599931, 599939, '2026-12-24 19:12:58.329+00', 'b', 'checkmate', false, '0c4999148425141a8940e81d', '2026-12-24 19:12:58.138158+00', '2026-12-24 19:12:58.155+00', '2026-12-24 19:12:58.329+00', '2026-12-24 19:12:58.33756+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('9f1cc666-c72f-43bc-9c9a-ef39f9153c00', '00000000-0000-4000-8000-000000000004', NULL, '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Mini', '3day', 'open', 'public', 'w', 'w', 259200000, 259200000, NULL, NULL, NULL, false, 'f0e4b6c395e6c87cb25104ef', '2026-12-24 19:12:58.875165+00', NULL, NULL, '2026-12-24 19:12:58.875165+00', '2026-12-27 19:12:58.873+00', false, false) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('bd764b74-e11b-442f-8462-e8d3d87143a8', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599947, 599944, '2026-12-24 19:12:58.525+00', 'b', 'checkmate', false, '695653d0efd1f02864b5814a', '2026-12-24 19:12:58.355544+00', '2026-12-24 19:12:58.372+00', '2026-12-24 19:12:58.525+00', '2026-12-24 19:12:58.534149+00', NULL, true, true) ON CONFLICT DO NOTHING;


--
-- Data for Name: match_chat_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_events; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_moves; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.match_moves VALUES ('e18fbc9f-cdf7-446a-b13d-7e339413f9f2', '0b646214-1786-4afc-a00d-f189960b816f', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599963, '2026-12-24 19:12:58.240179+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('62d391e8-9bfe-47cb-85d7-c963c275aa30', '0b646214-1786-4afc-a00d-f189960b816f', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599965, '2026-12-24 19:12:58.275564+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('75460ed2-ca78-4330-b884-70d2ab3e0fe0', '0b646214-1786-4afc-a00d-f189960b816f', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599931, '2026-12-24 19:12:58.306437+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('d7cef196-0473-4dc6-aa37-281951aa93d0', '0b646214-1786-4afc-a00d-f189960b816f', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599939, '2026-12-24 19:12:58.332224+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('53a8db45-66ab-4064-800f-6912ed84e8b0', 'bd764b74-e11b-442f-8462-e8d3d87143a8', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599975, '2026-12-24 19:12:58.444239+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('dcb298e4-9896-46dc-b060-774eb7e8fb0f', 'bd764b74-e11b-442f-8462-e8d3d87143a8', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599971, '2026-12-24 19:12:58.472828+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('e512ecbd-0afa-414b-8545-ec20c2b91894', 'bd764b74-e11b-442f-8462-e8d3d87143a8', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599947, '2026-12-24 19:12:58.501011+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('d2314701-32b4-46c4-b88a-abf144a02527', 'bd764b74-e11b-442f-8462-e8d3d87143a8', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599944, '2026-12-24 19:12:58.528599+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('6ae72bd9-7bfe-440e-8a7d-026ecb893374', '9d339e0b-b841-4b50-8bf6-0fd7709ccfac', 0, '{"to": {"c": 0, "r": 2}, "from": {"c": 0, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:12:58.61884+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('edd31d18-ba42-41a5-bfed-4c2d00f36146', '9d339e0b-b841-4b50-8bf6-0fd7709ccfac', 1, '{"to": {"c": 0, "r": 5}, "from": {"c": 0, "r": 6}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:12:58.675719+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('a02e3920-2663-4abe-81de-57fac87a34ab', '9d339e0b-b841-4b50-8bf6-0fd7709ccfac', 2, '{"to": {"c": 1, "r": 2}, "from": {"c": 1, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:12:58.712333+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('3d4df865-5c3f-43e8-b970-895de3662311', '9d339e0b-b841-4b50-8bf6-0fd7709ccfac', 3, '{"to": {"c": 0, "r": 4}, "from": {"c": 0, "r": 5}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:12:58.752886+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('07f5812a-314d-4563-94f9-37b2900641f2', '9d339e0b-b841-4b50-8bf6-0fd7709ccfac', 4, '{"to": {"c": 2, "r": 2}, "from": {"c": 2, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:12:58.806991+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('f2ae017d-0818-4fe2-b510-4c47a2486cad', '9d339e0b-b841-4b50-8bf6-0fd7709ccfac', 5, '{"to": {"c": 0, "r": 3}, "from": {"c": 0, "r": 4}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:12:58.858772+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.notifications VALUES ('faa73a9f-8b32-4973-81a4-55be7faf242f', '00000000-0000-4000-8000-000000000001', 'variant_promoted', 'Your variant "Ferret Frenzy" is now a signature variant!', 'An admin promoted your variant into the signature collection. Players can now discover it on the home page.', '/g/ferret-frenzy-89mjh', '{"target_id": "81e1bf63-fcf1-4784-b5a2-e61b389977be", "target_name": "Ferret Frenzy", "target_slug": "ferret-frenzy-89mjh", "target_type": "variant"}', NULL, '2026-12-24 19:12:57.817529+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('ad9e9894-67b6-4078-b390-1dd2f6fd1d4c', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:12:59.095065+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('e75dfea5-972d-47e6-b2eb-fb5207495123', '00000000-0000-4000-8000-000000000009', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:12:59.095065+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: piece_ability_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: piece_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.piece_likes VALUES ('08a5045f-e0bf-4333-891b-96704fcbeef5', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:12:57.356032+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('8089575c-944b-4054-9762-485a3a801321', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:12:57.40178+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('8089575c-944b-4054-9762-485a3a801321', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:12:57.414543+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('f032bb09-3a1c-4aaa-bcca-419ea3ad15b7', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:12:57.459697+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('f032bb09-3a1c-4aaa-bcca-419ea3ad15b7', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:12:57.472608+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('f032bb09-3a1c-4aaa-bcca-419ea3ad15b7', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:12:57.484991+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('f87fbaf3-251d-4360-86f0-c650367ba1a7', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:12:57.526248+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('f87fbaf3-251d-4360-86f0-c650367ba1a7', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:12:57.538086+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('f87fbaf3-251d-4360-86f0-c650367ba1a7', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:12:57.550223+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: play_notice_log; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profile_favorites; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000001', 'test_player', 'Test Player', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000002', 'mossy_rook', 'Mossy Rook', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000003', 'penny_forks', 'Penny Forks', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000004', 'quiet_otter', 'Quiet Otter', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000005', 'sir_blunder', 'Sir Blunder', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000006', 'nightowl64', 'Night Owl', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000007', 'gambit_gus', 'Gambit Gus', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000008', 'zugzwanda', 'Zugzwanda', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000009', 'test_boss', 'Test Boss', '2026-12-24 19:12:53.696487+00', '2026-12-24 19:12:53.702773+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:12:53.702773+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:12:53.702773+00', false, NULL, false, true, '2026-12-24 19:12:53.702773+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: push_subscriptions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: rate_limits; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.rate_limits VALUES ('support:648526b7a08ba46726be5d22ad2528e6', '2026-12-24 19:12:59.064524+00', 1) ON CONFLICT DO NOTHING;
INSERT INTO public.rate_limits VALUES ('support:all', '2026-12-24 19:12:59.070826+00', 1) ON CONFLICT DO NOTHING;


--
-- Data for Name: ratings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solo_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.solo_games VALUES ('76deb39f-02ea-4886-939e-de18e00d6a11', '00000000-0000-4000-8000-000000000001', '5x5', '{"cols": 5, "rows": 5, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "N"}, {"c": 0, "r": 4, "color": "b", "pieceId": "N"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 4, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 4, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "N"}, {"c": 3, "r": 4, "color": "b", "pieceId": "N"}, {"c": 4, "r": 0, "color": "w", "pieceId": "N"}, {"c": 4, "r": 4, "color": "b", "pieceId": "N"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 3, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 3, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 3, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 3, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 3, "color": "b", "pieceId": "P"}], "customPieces": []}', 'easy', 'w', 'w', 'resign', '[{"to": {"c": 1, "r": 2}, "from": {"c": 0, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 2}, "from": {"c": 2, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 4, "r": 2}, "from": {"c": 3, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 1}, "from": {"c": 1, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 3, "r": 0}, "from": {"c": 2, "r": 0}, "piece": {"id": "K", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 1}, "from": {"c": 0, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}]', 8, '2026-12-24 19:12:58.895745+00', '2026-12-24 19:12:58.895745+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: support_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.support_messages VALUES ('cc1fe8e4-317f-4599-a96a-89040a3c5477', '00000000-0000-4000-8000-000000000006', 'idea', 'Could we have a longer clock?', NULL, 'open', '2026-12-24 19:12:59.078162+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: topic_suggestions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.user_roles VALUES ('76251de0-316d-40f9-ae38-4407126b4f49', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'admin', '2026-12-24 19:12:51.43568+00') ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles VALUES ('60157d46-4d8b-4e2e-9085-c5631ddac641', '00000000-0000-4000-8000-000000000009', 'admin', '2026-12-24 19:12:53.704278+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: variant_plays; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.variant_plays VALUES ('82507ea2-14c8-4a29-af62-d88543202893', '81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:12:57.719384+00', '2026-12-24 19:12:57.719384+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('10e3dadf-8efa-4278-b4b1-aecc1830b949', '81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:12:57.750166+00', '2026-12-24 19:12:57.750166+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('8e8ecd50-72dc-4044-bfd1-aa02f39665f8', '81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:12:57.68537+00', '2026-12-24 19:12:57.767893+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('4e32e934-8497-4905-a528-13448bcf5ae6', '81e1bf63-fcf1-4784-b5a2-e61b389977be', '00000000-0000-4000-8000-000000000005', 2, '2026-12-24 19:12:57.704797+00', '2026-12-24 19:12:57.782797+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('ea543075-4f3f-48ba-9d88-d378136f680c', '9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:12:57.939636+00', '2026-12-24 19:12:57.939636+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('aa1c6ae0-7b2f-4701-8d65-62123d06b832', '9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:12:57.953887+00', '2026-12-24 19:12:57.953887+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('1bebaa89-9d8d-4397-a600-f2d7dce0d7f0', '9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:12:57.969238+00', '2026-12-24 19:12:57.969238+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('47b1fe99-d9f3-4b43-935d-a530f1a2f10f', '9e94b660-2d7e-4488-8fbe-824fb7f88e43', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:12:57.924608+00', '2026-12-24 19:12:57.986306+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('97576a67-2802-4f76-a640-72ed4d90c8a6', 'e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:12:58.081346+00', '2026-12-24 19:12:58.081346+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('8f303fad-5636-4c9c-8055-6a21964ff3b0', 'e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:12:58.095113+00', '2026-12-24 19:12:58.095113+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('f5d3f74b-07d7-450a-89b3-d327858c6f15', 'e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:12:58.109571+00', '2026-12-24 19:12:58.109571+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('bbf7ca34-8627-4cef-b707-b408ff009ca3', 'e0f6442c-71ea-4f45-997b-5ca8f068103d', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:12:58.123441+00', '2026-12-24 19:12:58.123441+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- Data for Name: objects; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- PostgreSQL database dump complete
--



--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)


--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: -
--

INSERT INTO auth.users VALUES ('035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'owner@example.test', '{}', false, '2026-12-24 19:40:48.687327+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001', 'player1@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000002', 'player2@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000003', 'player3@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000004', 'player4@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000005', 'player5@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000006', 'player6@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000007', 'player7@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000008', 'player8@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000009', 'boss@prism.test', '{}', false, '2026-12-24 19:40:51.463034+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: admin_audit_log; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.admin_audit_log VALUES ('fcf2ed9b-cf59-4313-b463-2ec54a69504d', '00000000-0000-4000-8000-000000000009', 'published_game.flags', 'published_game', 'ec953c4a-d443-4519-8d75-828d754187b5', '{"is_featured": true}', '2026-12-24 19:40:55.444233+00') ON CONFLICT DO NOTHING;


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

INSERT INTO public.custom_pieces VALUES ('d1d033e5-810e-43f1-b190-dbb8ad760b55', '00000000-0000-4000-8000-000000000001', 'ferret-dgbuz', 'Ferret', 'Hops two squares in any straight line.', '{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}', 'public', 1, 0, '2026-12-24 19:40:54.97166+00', '2026-12-24 19:40:55.012755+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('11a4fbf8-2b0f-4344-9a61-365944af8790', '00000000-0000-4000-8000-000000000002', 'comet-mqf5c', 'Comet', 'Slides up to four squares on a diagonal.', '{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}', 'public', 2, 0, '2026-12-24 19:40:55.027637+00', '2026-12-24 19:40:55.072485+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('8460f7a6-0f98-4bd8-b9f3-6c5a9c53b373', '00000000-0000-4000-8000-000000000003', 'lantern-3xoz2', 'Lantern', 'Steps one square any way.', '{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": -1, "dr": -1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": -1}, {"dc": -1, "dr": 0}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 1}]}}', 'public', 3, 0, '2026-12-24 19:40:55.085322+00', '2026-12-24 19:40:55.142013+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('a2a9f31e-ddd2-4ea0-9d37-bbdc80fd2986', '00000000-0000-4000-8000-000000000004', 'heron-yy82b', 'Heron', 'Leaps three forward or back, one to the side.', '{"id": "u:heron", "name": "Heron", "emoji": true, "glyph": "🦩", "movement": {"leaps": [{"dc": 1, "dr": 3}, {"dc": -1, "dr": 3}, {"dc": 1, "dr": -3}, {"dc": -1, "dr": -3}]}}', 'public', 3, 0, '2026-12-24 19:40:55.156369+00', '2026-12-24 19:40:55.208369+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: forum_topics; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_topics VALUES ('f106196b-82e9-454d-9b67-32a9b625f175', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🎨 Share Your Custom Games', 'Built something wild in the sandbox? Post it here!

Use the **Share** button on the play screen to attach your design — other players will be able to load it with one tap. The most interesting submissions may be promoted to the Featured Game spotlight.', 0, 0, '2026-12-24 19:40:48.934315+00', '2026-12-24 19:40:48.934315+00', '2026-12-24 19:40:48.934315+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('47540f2a-05fc-499e-b940-2c7e5a979f2d', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🔺 Welcome to Prism Chess', 'Welcome, challenger.

This is the community hub for Prism Chess. Use it to share variant designs, swap strategy, and report bugs.

A few starter threads:
• Featured Game — spotlighted variants chosen by the admins.
• Share Your Custom Games — post your sandbox creations and let others play them.

Have fun, and may your light split many ways.', 0, 0, '2026-12-24 19:40:48.931722+00', '2026-12-24 19:40:48.931722+00', '2026-12-24 19:40:48.973614+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('633e4ddc-2e3b-41ba-9227-e6c1ab5d1726', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '⭐ Featured Game: Grand Menagerie', 'This month''s featured game is **Grand Menagerie** — a 12×12 showcase of every custom piece in Prism Chess. Juggernauts anchor the wings, shapeshifter pawns lead the charge, and dragons + archers add bite to the middle game.

Load it from the home screen and try it against the AI. Share your favorite moments below!

*As more players submit their own designs, we''ll cycle new ones into the spotlight.*', 0, 0, '2026-12-24 19:40:48.933051+00', '2026-12-24 19:40:48.933051+00', '2026-12-24 19:40:48.977917+00', NULL, NULL, true, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('a1803fee-6e20-46fb-8325-15e9e52cc040', '00000000-0000-4000-8000-000000000009', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', 1, 0, '2026-12-24 19:40:56.77287+00', '2026-12-24 19:40:56.745644+00', '2026-12-24 19:40:56.77287+00', NULL, NULL, false, false, NULL, false, true, 'updates', '[]', 'update') ON CONFLICT DO NOTHING;


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.announcements VALUES ('bc8568d3-5bea-43f6-b9ad-e488d3452754', 'We''re live — and you''re early.', 'Prism Chess just opened its doors. Custom pieces, custom variants, AI play, and friend challenges are all here today. Jump into the forum, share what you build, and help steer where this goes next.', NULL, NULL, 'welcome', true, true, NULL, '2026-12-24 19:40:50.334875+00', NULL, '2026-12-24 19:40:50.334875+00', '2026-12-24 19:40:50.334875+00', '[]', false) ON CONFLICT DO NOTHING;
INSERT INTO public.announcements VALUES ('73faf5be-20e6-4362-8049-ac935273e2fa', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', NULL, NULL, 'update', false, true, 'a1803fee-6e20-46fb-8325-15e9e52cc040', '2026-12-24 19:40:56.751203+00', '00000000-0000-4000-8000-000000000009', '2026-12-24 19:40:56.751203+00', '2026-12-24 19:40:56.751203+00', '[]', true) ON CONFLICT DO NOTHING;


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

INSERT INTO public.dm_threads VALUES ('fe53f872-3da9-4086-9642-7d8b8db30d30', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:40:56.708832+00', '2026-12-24 19:40:56.697683+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: dm_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.dm_messages VALUES ('49f65244-96f0-41f1-9476-b8372b6a0378', 'fe53f872-3da9-4086-9642-7d8b8db30d30', '00000000-0000-4000-8000-000000000002', 'Good game! Your move in The Menagerie.', '2026-12-24 19:40:56.708832+00', NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: email_subscribers; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_likes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_replies; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_replies VALUES ('4ee5bbe6-7290-4a4a-90bc-ead284a6ff49', 'a1803fee-6e20-46fb-8325-15e9e52cc040', '00000000-0000-4000-8000-000000000003', 'The Prism set looks great.', 0, '2026-12-24 19:40:56.77287+00', '2026-12-24 19:40:56.77287+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: friendships; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.friendships VALUES ('d302fb9f-2205-44af-802a-e3f60cdf6d89', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'pending', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:40:56.639792+00', '2026-12-24 19:40:56.639792+00') ON CONFLICT DO NOTHING;
INSERT INTO public.friendships VALUES ('ec559c8b-f8e1-4100-a336-226e8de1ec93', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'accepted', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:40:56.652834+00', '2026-12-24 19:40:56.681454+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: published_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.published_games VALUES ('e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000003', 'tiny-lanterns-c8ngt', 'Tiny Lanterns', 'A small board and a slow glow.', '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": 0, "dr": 1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}}]}', NULL, 3, 1, '2026-12-24 19:40:55.65508+00', '2026-12-24 19:40:55.711976+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000002', 'comet-clash-3uq6r', 'Comet Clash', 'Bishops with a shorter fuse.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}]}', NULL, 4, 1, '2026-12-24 19:40:55.473707+00', '2026-12-24 19:40:55.555505+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000001', 'ferret-frenzy-zlcl2', 'Ferret Frenzy', 'Knights are gone. Ferrets hop in.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}]}', NULL, 5, 1, '2026-12-24 19:40:55.22986+00', '2026-12-24 19:40:55.438069+00', false, true, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('797ce169-3cb4-4903-a544-eeae587a43c8', '00000000-0000-4000-8000-000000000004', 'attack-show-msz71', 'Attack Show', 'Every attack animation in one place. Tap a piece in your back two rows, then a target.', '{"cols": 9, "rows": 9, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 8, "r": 0, "color": "w", "pieceId": "K"}, {"c": 8, "r": 8, "color": "b", "pieceId": "K"}, {"c": 0, "r": 0, "color": "w", "pieceId": "u:s-arrow"}, {"c": 0, "r": 1, "color": "w", "pieceId": "u:s-lightning"}, {"c": 0, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 0, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 0, "r": 8, "color": "b", "pieceId": "u:s-arrow"}, {"c": 0, "r": 7, "color": "b", "pieceId": "u:s-lightning"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:s-arrow-explosion"}, {"c": 1, "r": 1, "color": "w", "pieceId": "u:s-explosion"}, {"c": 1, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 1, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 1, "r": 8, "color": "b", "pieceId": "u:s-arrow-explosion"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:s-explosion"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:s-boulder"}, {"c": 2, "r": 1, "color": "w", "pieceId": "u:s-shark"}, {"c": 2, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 2, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 2, "r": 8, "color": "b", "pieceId": "u:s-boulder"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:s-shark"}, {"c": 3, "r": 0, "color": "w", "pieceId": "u:s-cannonball"}, {"c": 3, "r": 1, "color": "w", "pieceId": "u:s-fire"}, {"c": 3, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 3, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 3, "r": 8, "color": "b", "pieceId": "u:s-cannonball"}, {"c": 3, "r": 7, "color": "b", "pieceId": "u:s-fire"}, {"c": 4, "r": 0, "color": "w", "pieceId": "u:s-fireball"}, {"c": 4, "r": 1, "color": "w", "pieceId": "u:s-burst"}, {"c": 4, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 4, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 4, "r": 8, "color": "b", "pieceId": "u:s-fireball"}, {"c": 4, "r": 7, "color": "b", "pieceId": "u:s-burst"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:s-ice"}, {"c": 5, "r": 1, "color": "w", "pieceId": "u:c-chomp"}, {"c": 5, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 5, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 5, "r": 8, "color": "b", "pieceId": "u:s-ice"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:c-chomp"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:s-bolt"}, {"c": 6, "r": 1, "color": "w", "pieceId": "u:c-shark"}, {"c": 6, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 6, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 6, "r": 8, "color": "b", "pieceId": "u:s-bolt"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:c-shark"}, {"c": 7, "r": 0, "color": "w", "pieceId": "u:s-dagger"}, {"c": 7, "r": 1, "color": "w", "pieceId": "u:c-explosion"}, {"c": 7, "r": 5, "color": "b", "pieceId": "u:s-target"}, {"c": 7, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 7, "r": 8, "color": "b", "pieceId": "u:s-dagger"}, {"c": 7, "r": 7, "color": "b", "pieceId": "u:c-explosion"}], "customPieces": [{"fx": {"shot": "arrow"}, "id": "u:s-arrow", "name": "Arrow", "emoji": true, "glyph": "🏹", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "arrow-explosion"}, "id": "u:s-arrow-explosion", "name": "Exploding arrow", "emoji": true, "glyph": "🎇", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "boulder"}, "id": "u:s-boulder", "name": "Boulder", "emoji": true, "glyph": "🪨", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "cannonball"}, "id": "u:s-cannonball", "name": "Cannonball", "emoji": true, "glyph": "💣", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "fireball"}, "id": "u:s-fireball", "name": "Fireball", "emoji": true, "glyph": "🔥", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "ice"}, "id": "u:s-ice", "name": "Ice shard", "emoji": true, "glyph": "🧊", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "bolt"}, "id": "u:s-bolt", "name": "Magic bolt", "emoji": true, "glyph": "🔮", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "dagger"}, "id": "u:s-dagger", "name": "Dagger", "emoji": true, "glyph": "🗡️", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -5}, {"dc": 0, "dr": -6}]}, "timing": "replace"}}, {"fx": {"shot": "lightning"}, "id": "u:s-lightning", "name": "Lightning", "emoji": true, "glyph": "⚡", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "explosion"}, "id": "u:s-explosion", "name": "Explosion", "emoji": true, "glyph": "💥", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "shark"}, "id": "u:s-shark", "name": "Shark", "emoji": true, "glyph": "🦈", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "fire"}, "id": "u:s-fire", "name": "Fire breath", "emoji": true, "glyph": "🐲", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "burst"}, "id": "u:s-burst", "name": "Magic burst", "emoji": true, "glyph": "✨", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"capture": "chomp"}, "id": "u:c-chomp", "name": "Chomper", "emoji": true, "glyph": "🐸", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -4}]}, "facesForward": true}, {"fx": {"capture": "shark"}, "id": "u:c-shark", "name": "Diver", "emoji": true, "glyph": "🐬", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -4}]}, "facesForward": true}, {"fx": {"capture": "explosion"}, "id": "u:c-explosion", "name": "Crasher", "emoji": true, "glyph": "☄️", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -4}]}, "facesForward": true}, {"id": "u:s-target", "name": "Target", "emoji": true, "glyph": "🎯", "immobile": true}]}', NULL, 2, 1, '2026-12-24 19:40:55.790294+00', '2026-12-24 19:40:55.829438+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: game_comments; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_comments VALUES ('dfafb13f-8c28-46c2-98da-dc4915eaae96', 'ec953c4a-d443-4519-8d75-828d754187b5', NULL, '00000000-0000-4000-8000-000000000005', 'Great fun on a phone.', '2026-12-24 19:40:55.322467+00', '2026-12-24 19:40:55.322467+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('400a9e94-937f-4148-8dc3-dccb93d6b81d', '7ef41955-0487-4876-948d-464a9dc4857b', NULL, '00000000-0000-4000-8000-000000000006', 'Lost twice, loved it.', '2026-12-24 19:40:55.555505+00', '2026-12-24 19:40:55.555505+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('f01c9909-d8c0-48b8-96e4-b76771a0237c', 'e9c81d52-83e2-45ba-b846-f4459f46be0d', NULL, '00000000-0000-4000-8000-000000000007', 'Short and mean. More please!', '2026-12-24 19:40:55.711976+00', '2026-12-24 19:40:55.711976+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('e6114284-01d4-40b1-b454-4e07bc466d17', '797ce169-3cb4-4903-a544-eeae587a43c8', NULL, '00000000-0000-4000-8000-000000000008', 'The shark got me.', '2026-12-24 19:40:55.829438+00', '2026-12-24 19:40:55.829438+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: game_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_likes VALUES ('ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000004', '2026-12-24 19:40:55.249674+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:40:55.264204+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:40:55.278606+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:40:55.295176+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:40:55.309874+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:40:55.505927+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:40:55.520486+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:40:55.532524+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:40:55.545103+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:40:55.673871+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:40:55.689316+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:40:55.701771+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('797ce169-3cb4-4903-a544-eeae587a43c8', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:40:55.80736+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('797ce169-3cb4-4903-a544-eeae587a43c8', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:40:55.819767+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: matches; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.matches VALUES ('f6ceff50-5dd6-4327-82d2-5fb52e8e220f', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {"X": 2}, "w": {"X": 2}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "A"}, {"c": 1, "r": 0, "color": "w", "pieceId": "D"}, {"c": 2, "r": 0, "color": "w", "pieceId": "W"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Z"}, {"c": 4, "r": 0, "color": "w", "pieceId": "G"}, {"c": 5, "r": 0, "color": "w", "pieceId": "W"}, {"c": 6, "r": 0, "color": "w", "pieceId": "D"}, {"c": 7, "r": 0, "color": "w", "pieceId": "A"}, {"c": 0, "r": 7, "color": "b", "pieceId": "A"}, {"c": 1, "r": 7, "color": "b", "pieceId": "D"}, {"c": 2, "r": 7, "color": "b", "pieceId": "W"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Z"}, {"c": 4, "r": 7, "color": "b", "pieceId": "L"}, {"c": 5, "r": 7, "color": "b", "pieceId": "W"}, {"c": 6, "r": 7, "color": "b", "pieceId": "D"}, {"c": 7, "r": 7, "color": "b", "pieceId": "A"}, {"c": 0, "r": 1, "color": "w", "pieceId": "S"}, {"c": 0, "r": 6, "color": "b", "pieceId": "S"}, {"c": 1, "r": 1, "color": "w", "pieceId": "S"}, {"c": 1, "r": 6, "color": "b", "pieceId": "S"}, {"c": 2, "r": 1, "color": "w", "pieceId": "S"}, {"c": 2, "r": 6, "color": "b", "pieceId": "S"}, {"c": 3, "r": 1, "color": "w", "pieceId": "S"}, {"c": 3, "r": 6, "color": "b", "pieceId": "S"}, {"c": 4, "r": 1, "color": "w", "pieceId": "S"}, {"c": 4, "r": 6, "color": "b", "pieceId": "S"}, {"c": 5, "r": 1, "color": "w", "pieceId": "S"}, {"c": 5, "r": 6, "color": "b", "pieceId": "S"}, {"c": 6, "r": 1, "color": "w", "pieceId": "S"}, {"c": 6, "r": 6, "color": "b", "pieceId": "S"}, {"c": 7, "r": 1, "color": "w", "pieceId": "S"}, {"c": 7, "r": 6, "color": "b", "pieceId": "S"}], "customPieces": []}', 'The Menagerie', '3day', 'active', 'link', 'w', 'w', 259200000, 259200000, '2026-12-24 19:40:56.589+00', NULL, NULL, false, '56d0fA8zgfPbNOTg', '2026-12-24 19:40:56.328388+00', '2026-12-24 19:40:56.353+00', NULL, '2026-12-24 19:40:56.604793+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('02522a3f-a8e2-4867-b9c3-9d287498d7a1', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599934, 599936, '2026-12-24 19:40:56.099+00', 'b', 'checkmate', false, 'mjT-DbnL0RH2Ib5q', '2026-12-24 19:40:55.882776+00', '2026-12-24 19:40:55.914+00', '2026-12-24 19:40:56.099+00', '2026-12-24 19:40:56.108269+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('074d41d2-97a2-4363-b004-e5ac85e87da1', '00000000-0000-4000-8000-000000000004', NULL, '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Mini', '3day', 'open', 'public', 'w', 'w', 259200000, 259200000, NULL, NULL, NULL, false, 'HNLjHP2LzTRH2c9z', '2026-12-24 19:40:56.61437+00', NULL, NULL, '2026-12-24 19:40:56.61437+00', '2026-12-27 19:40:56.612+00', false, false) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('5ee2e92d-2b32-48cd-84fd-f92a3123cf0d', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599950, 599942, '2026-12-24 19:40:56.302+00', 'b', 'checkmate', false, 'E1lLWmqK8K5STS9C', '2026-12-24 19:40:56.120656+00', '2026-12-24 19:40:56.145+00', '2026-12-24 19:40:56.302+00', '2026-12-24 19:40:56.309863+00', NULL, true, true) ON CONFLICT DO NOTHING;


--
-- Data for Name: match_chat_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_events; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_moves; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.match_moves VALUES ('910c67a5-5581-41f8-b56b-e35a859e14c5', '02522a3f-a8e2-4867-b9c3-9d287498d7a1', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599970, '2026-12-24 19:40:56.003272+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('bdd54081-1ed2-4ea7-99a8-5c2274454318', '02522a3f-a8e2-4867-b9c3-9d287498d7a1', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599963, '2026-12-24 19:40:56.040497+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('74ef76fc-5f90-4db6-94dd-fb83da975b87', '02522a3f-a8e2-4867-b9c3-9d287498d7a1', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599934, '2026-12-24 19:40:56.076307+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('f623440c-f106-4bfa-a413-ddfcea97f93b', '02522a3f-a8e2-4867-b9c3-9d287498d7a1', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599936, '2026-12-24 19:40:56.102976+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('bd76fb6b-cd16-41dc-9dab-d1b12573187e', '5ee2e92d-2b32-48cd-84fd-f92a3123cf0d', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599978, '2026-12-24 19:40:56.219631+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('be3d4988-7d90-48f1-b945-a4c486118c86', '5ee2e92d-2b32-48cd-84fd-f92a3123cf0d', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599972, '2026-12-24 19:40:56.247873+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('8288d874-3d50-4cc9-9807-3163f19ae6ee', '5ee2e92d-2b32-48cd-84fd-f92a3123cf0d', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599950, '2026-12-24 19:40:56.27529+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('858979c5-c1dd-4ae8-9fe7-db41e32ab91c', '5ee2e92d-2b32-48cd-84fd-f92a3123cf0d', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599942, '2026-12-24 19:40:56.305236+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('ebf8b8a3-56ca-4e2c-8fe0-099909bf36ed', 'f6ceff50-5dd6-4327-82d2-5fb52e8e220f', 0, '{"to": {"c": 0, "r": 2}, "from": {"c": 0, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:40:56.414879+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('318d6182-9749-4505-920b-c93b61f079bd', 'f6ceff50-5dd6-4327-82d2-5fb52e8e220f', 1, '{"to": {"c": 0, "r": 5}, "from": {"c": 0, "r": 6}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:40:56.446017+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('ef0ef1f3-7f3f-4951-8366-8d00d27a2e87', 'f6ceff50-5dd6-4327-82d2-5fb52e8e220f', 2, '{"to": {"c": 1, "r": 2}, "from": {"c": 1, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:40:56.476217+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('edd35834-fc6c-46ef-805f-a5501da24ec4', 'f6ceff50-5dd6-4327-82d2-5fb52e8e220f', 3, '{"to": {"c": 0, "r": 4}, "from": {"c": 0, "r": 5}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:40:56.514897+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('3210d9d0-0a40-4a19-b1ac-d5b718ee9c62', 'f6ceff50-5dd6-4327-82d2-5fb52e8e220f', 4, '{"to": {"c": 2, "r": 2}, "from": {"c": 2, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:40:56.55968+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('80a1841b-b9e1-4adf-a985-9bf62c2790ce', 'f6ceff50-5dd6-4327-82d2-5fb52e8e220f', 5, '{"to": {"c": 0, "r": 3}, "from": {"c": 0, "r": 4}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:40:56.600765+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.notifications VALUES ('85062b72-3495-44bf-bba5-5af3fffbc1ea', '00000000-0000-4000-8000-000000000001', 'variant_promoted', 'Your variant "Ferret Frenzy" is now a signature variant!', 'An admin promoted your variant into the signature collection. Players can now discover it on the home page.', '/g/ferret-frenzy-zlcl2', '{"target_id": "ec953c4a-d443-4519-8d75-828d754187b5", "target_name": "Ferret Frenzy", "target_slug": "ferret-frenzy-zlcl2", "target_type": "variant"}', NULL, '2026-12-24 19:40:55.45249+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('a93b37ce-eccb-471c-bf40-c294074c3c91', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', 'Tap to start "Classic Chess".', '/multiplayer/02522a3f-a8e2-4867-b9c3-9d287498d7a1', '{}', NULL, '2026-12-24 19:40:55.928093+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('d0f542cc-06e3-4e21-900f-a745da658201', '00000000-0000-4000-8000-000000000003', 'match_joined', 'Test Player joined your game', 'Tap to start "Classic Chess".', '/multiplayer/5ee2e92d-2b32-48cd-84fd-f92a3123cf0d', '{}', NULL, '2026-12-24 19:40:56.154714+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('b227111f-c772-47c8-86e9-bbf98f39ef26', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', '"The Menagerie" has started.', '/multiplayer/f6ceff50-5dd6-4327-82d2-5fb52e8e220f', '{}', NULL, '2026-12-24 19:40:56.360376+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('6d1799aa-f54a-4a26-a8b7-48d4b408587d', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:40:56.836093+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('06e0df44-127a-48df-9db4-622e3c61fd15', '00000000-0000-4000-8000-000000000009', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:40:56.836093+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: piece_ability_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: piece_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.piece_likes VALUES ('d1d033e5-810e-43f1-b190-dbb8ad760b55', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:40:55.012755+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('11a4fbf8-2b0f-4344-9a61-365944af8790', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:40:55.059285+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('11a4fbf8-2b0f-4344-9a61-365944af8790', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:40:55.072485+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('8460f7a6-0f98-4bd8-b9f3-6c5a9c53b373', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:40:55.116011+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('8460f7a6-0f98-4bd8-b9f3-6c5a9c53b373', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:40:55.130079+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('8460f7a6-0f98-4bd8-b9f3-6c5a9c53b373', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:40:55.142013+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('a2a9f31e-ddd2-4ea0-9d37-bbdc80fd2986', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:40:55.183732+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('a2a9f31e-ddd2-4ea0-9d37-bbdc80fd2986', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:40:55.195299+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('a2a9f31e-ddd2-4ea0-9d37-bbdc80fd2986', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:40:55.208369+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: play_notice_log; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profile_favorites; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000001', 'test_player', 'Test Player', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000002', 'mossy_rook', 'Mossy Rook', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000003', 'penny_forks', 'Penny Forks', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000004', 'quiet_otter', 'Quiet Otter', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000005', 'sir_blunder', 'Sir Blunder', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000006', 'nightowl64', 'Night Owl', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000007', 'gambit_gus', 'Gambit Gus', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000008', 'zugzwanda', 'Zugzwanda', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000009', 'test_boss', 'Test Boss', '2026-12-24 19:40:51.463034+00', '2026-12-24 19:40:51.472281+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:40:51.472281+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:40:51.472281+00', false, NULL, false, true, '2026-12-24 19:40:51.472281+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: push_subscriptions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: rate_limits; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.rate_limits VALUES ('support:648526b7a08ba46726be5d22ad2528e6', '2026-12-24 19:40:56.782228+00', 1) ON CONFLICT DO NOTHING;
INSERT INTO public.rate_limits VALUES ('support:all', '2026-12-24 19:40:56.789572+00', 1) ON CONFLICT DO NOTHING;


--
-- Data for Name: ratings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solo_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.solo_games VALUES ('ad2e3fa3-7547-4b4d-9283-3f1f2c10f076', '00000000-0000-4000-8000-000000000001', '5x5', '{"cols": 5, "rows": 5, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "N"}, {"c": 0, "r": 4, "color": "b", "pieceId": "N"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 4, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 4, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "N"}, {"c": 3, "r": 4, "color": "b", "pieceId": "N"}, {"c": 4, "r": 0, "color": "w", "pieceId": "N"}, {"c": 4, "r": 4, "color": "b", "pieceId": "N"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 3, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 3, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 3, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 3, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 3, "color": "b", "pieceId": "P"}], "customPieces": []}', 'easy', 'w', 'w', 'resign', '[{"to": {"c": 1, "r": 2}, "from": {"c": 0, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 2}, "from": {"c": 2, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 4, "r": 2}, "from": {"c": 3, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 1}, "from": {"c": 1, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 3, "r": 0}, "from": {"c": 2, "r": 0}, "piece": {"id": "K", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 1}, "from": {"c": 0, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}]', 8, '2026-12-24 19:40:56.630206+00', '2026-12-24 19:40:56.630206+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: support_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.support_messages VALUES ('e8a25ee0-bc4d-45d8-b8e2-0cfa60b7e73d', '00000000-0000-4000-8000-000000000006', 'idea', 'Could we have a longer clock?', NULL, 'open', '2026-12-24 19:40:56.79756+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: topic_suggestions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.user_roles VALUES ('b5ea94db-8998-4242-b5ef-5ac60a013ffc', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'admin', '2026-12-24 19:40:48.910757+00') ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles VALUES ('6eefb6d3-58dd-44ea-84ed-e234e379d6ba', '00000000-0000-4000-8000-000000000009', 'admin', '2026-12-24 19:40:51.473604+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: variant_plays; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.variant_plays VALUES ('d9a4b74b-6f88-4334-8d95-b766fc1c2442', 'ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:40:55.374025+00', '2026-12-24 19:40:55.374025+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('8751d2d6-33a3-41cb-b324-0d495e067d0e', 'ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:40:55.388212+00', '2026-12-24 19:40:55.388212+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('a00c63ea-4b69-4155-bbb8-ce875d61cc2b', 'ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:40:55.339276+00', '2026-12-24 19:40:55.403489+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('59525241-5cab-4cd6-b0f7-02ec14e244b0', 'ec953c4a-d443-4519-8d75-828d754187b5', '00000000-0000-4000-8000-000000000005', 2, '2026-12-24 19:40:55.355286+00', '2026-12-24 19:40:55.417852+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('04dd621b-7434-448f-b2b5-aeafef3a9e77', '7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:40:55.587869+00', '2026-12-24 19:40:55.587869+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('b4c54311-ee27-41c2-94e3-7a23506e30d4', '7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:40:55.60213+00', '2026-12-24 19:40:55.60213+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('a2bf0712-1c71-44f3-9d92-355ea5a0bf44', '7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:40:55.620109+00', '2026-12-24 19:40:55.620109+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('55ba55c7-94c1-4dfd-93f6-88656a1c2366', '7ef41955-0487-4876-948d-464a9dc4857b', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:40:55.572606+00', '2026-12-24 19:40:55.635971+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('da995ff9-63ef-4acf-a2f5-ad98c4b6f79f', 'e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:40:55.726565+00', '2026-12-24 19:40:55.726565+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('f4c94c77-4f5f-4156-a714-0b09fb3da0e5', 'e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:40:55.741322+00', '2026-12-24 19:40:55.741322+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('5b7cae8c-4b5b-4ed9-8c00-93040312ab12', 'e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:40:55.755081+00', '2026-12-24 19:40:55.755081+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('b43b4294-72d2-4c06-b978-b322a6f0362c', 'e9c81d52-83e2-45ba-b846-f4459f46be0d', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:40:55.768827+00', '2026-12-24 19:40:55.768827+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('9f2e39ee-72a3-4116-9f57-eaf0b34031b1', '797ce169-3cb4-4903-a544-eeae587a43c8', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:40:55.842625+00', '2026-12-24 19:40:55.842625+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('7ba9a11e-a1f6-42a8-b20b-0e5fb74e6fbb', '797ce169-3cb4-4903-a544-eeae587a43c8', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:40:55.855553+00', '2026-12-24 19:40:55.855553+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('96ec7114-f595-4d7a-b800-379b5b0b812a', '797ce169-3cb4-4903-a544-eeae587a43c8', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:40:55.869632+00', '2026-12-24 19:40:55.869632+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- Data for Name: objects; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- PostgreSQL database dump complete
--



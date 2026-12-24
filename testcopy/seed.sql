--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)


--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: -
--

INSERT INTO auth.users VALUES ('035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'owner@example.test', '{}', false, '2026-12-24 19:36:13.838454+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001', 'player1@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000002', 'player2@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000003', 'player3@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000004', 'player4@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000005', 'player5@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000006', 'player6@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000007', 'player7@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000008', 'player8@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000009', 'boss@prism.test', '{}', false, '2026-12-24 19:36:16.511358+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: admin_audit_log; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.admin_audit_log VALUES ('90d18ce7-a66c-49d9-a356-48f14b54067c', '00000000-0000-4000-8000-000000000009', 'published_game.flags', 'published_game', '13c3408e-4706-442d-86ac-ae3290958ec9', '{"is_featured": true}', '2026-12-24 19:36:24.311154+00') ON CONFLICT DO NOTHING;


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

INSERT INTO public.custom_pieces VALUES ('25c2aef4-5114-4027-a7b4-b5c65efd4616', '00000000-0000-4000-8000-000000000001', 'ferret-u2zwc', 'Ferret', 'Hops two squares in any straight line.', '{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}', 'public', 1, 0, '2026-12-24 19:36:23.407104+00', '2026-12-24 19:36:23.473276+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('9eb55a56-e7b2-46b3-b9bc-af6335fb1ce9', '00000000-0000-4000-8000-000000000002', 'comet-dt1nx', 'Comet', 'Slides up to four squares on a diagonal.', '{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}', 'public', 2, 0, '2026-12-24 19:36:23.488083+00', '2026-12-24 19:36:23.537646+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('a1a373d2-9e93-4e0d-a0e6-23addccff642', '00000000-0000-4000-8000-000000000003', 'lantern-spn77', 'Lantern', 'Steps one square any way.', '{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": -1, "dr": -1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": -1}, {"dc": -1, "dr": 0}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 1}]}}', 'public', 3, 0, '2026-12-24 19:36:23.551559+00', '2026-12-24 19:36:23.607127+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.custom_pieces VALUES ('d2cd9e12-a34f-412e-a77a-73201a3cf573', '00000000-0000-4000-8000-000000000004', 'heron-1q9xr', 'Heron', 'Leaps three forward or back, one to the side.', '{"id": "u:heron", "name": "Heron", "emoji": true, "glyph": "🦩", "movement": {"leaps": [{"dc": 1, "dr": 3}, {"dc": -1, "dr": 3}, {"dc": 1, "dr": -3}, {"dc": -1, "dr": -3}]}}', 'public', 3, 0, '2026-12-24 19:36:23.619094+00', '2026-12-24 19:36:23.662463+00', false, false, NULL, NULL, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: forum_topics; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_topics VALUES ('b0592529-ee46-444b-bf44-b275d9e76404', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🎨 Share Your Custom Games', 'Built something wild in the sandbox? Post it here!

Use the **Share** button on the play screen to attach your design — other players will be able to load it with one tap. The most interesting submissions may be promoted to the Featured Game spotlight.', 0, 0, '2026-12-24 19:36:14.040364+00', '2026-12-24 19:36:14.040364+00', '2026-12-24 19:36:14.040364+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('743b94fc-ea81-4ff0-93c3-0c2d8bdb5b5c', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '🔺 Welcome to Prism Chess', 'Welcome, challenger.

This is the community hub for Prism Chess. Use it to share variant designs, swap strategy, and report bugs.

A few starter threads:
• Featured Game — spotlighted variants chosen by the admins.
• Share Your Custom Games — post your sandbox creations and let others play them.

Have fun, and may your light split many ways.', 0, 0, '2026-12-24 19:36:14.038897+00', '2026-12-24 19:36:14.038897+00', '2026-12-24 19:36:14.076715+00', NULL, NULL, false, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('9d6829a5-3665-4b42-9ff8-1946c3bd9efe', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', '⭐ Featured Game: Grand Menagerie', 'This month''s featured game is **Grand Menagerie** — a 12×12 showcase of every custom piece in Prism Chess. Juggernauts anchor the wings, shapeshifter pawns lead the charge, and dragons + archers add bite to the middle game.

Load it from the home screen and try it against the AI. Share your favorite moments below!

*As more players submit their own designs, we''ll cycle new ones into the spotlight.*', 0, 0, '2026-12-24 19:36:14.039805+00', '2026-12-24 19:36:14.039805+00', '2026-12-24 19:36:14.079498+00', NULL, NULL, true, true, NULL, false, false, NULL, '[]', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.forum_topics VALUES ('6a2d9867-a2fd-42f6-af82-db95b669c68b', '00000000-0000-4000-8000-000000000009', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', 1, 0, '2026-12-24 19:36:26.247066+00', '2026-12-24 19:36:26.154459+00', '2026-12-24 19:36:26.247066+00', NULL, NULL, false, false, NULL, false, true, 'updates', '[]', 'update') ON CONFLICT DO NOTHING;


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.announcements VALUES ('f852d3cd-1f8f-42bd-9271-f6ed51c67340', 'We''re live — and you''re early.', 'Prism Chess just opened its doors. Custom pieces, custom variants, AI play, and friend challenges are all here today. Jump into the forum, share what you build, and help steer where this goes next.', NULL, NULL, 'welcome', true, true, NULL, '2026-12-24 19:36:15.386633+00', NULL, '2026-12-24 19:36:15.386633+00', '2026-12-24 19:36:15.386633+00', '[]', false) ON CONFLICT DO NOTHING;
INSERT INTO public.announcements VALUES ('db8c2648-0136-4aed-b21a-fba47a5f6ff9', 'Version 1.2 is here (test post)', 'Chess sets, player pages, a support form and online play that keeps up.

This is a made-up post so you can see how an update looks.', NULL, NULL, 'update', false, true, '6a2d9867-a2fd-42f6-af82-db95b669c68b', '2026-12-24 19:36:26.163364+00', '00000000-0000-4000-8000-000000000009', '2026-12-24 19:36:26.163364+00', '2026-12-24 19:36:26.163364+00', '[]', true) ON CONFLICT DO NOTHING;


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

INSERT INTO public.dm_threads VALUES ('5dbbaa11-e282-439b-9df4-e32fae910114', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:36:26.035463+00', '2026-12-24 19:36:26.020205+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: dm_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.dm_messages VALUES ('329dc7f6-d700-4a77-af23-1a389285e361', '5dbbaa11-e282-439b-9df4-e32fae910114', '00000000-0000-4000-8000-000000000002', 'Good game! Your move in The Menagerie.', '2026-12-24 19:36:26.035463+00', NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: email_subscribers; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_likes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: forum_replies; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_replies VALUES ('d12cd6e7-68f7-4177-bbc6-dac4b309d22b', '6a2d9867-a2fd-42f6-af82-db95b669c68b', '00000000-0000-4000-8000-000000000003', 'The Prism set looks great.', 0, '2026-12-24 19:36:26.247066+00', '2026-12-24 19:36:26.247066+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: friendships; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.friendships VALUES ('2bd376ae-6d24-4271-9d79-59b5ddd67638', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'pending', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:36:25.945204+00', '2026-12-24 19:36:25.945204+00') ON CONFLICT DO NOTHING;
INSERT INTO public.friendships VALUES ('85534487-ff91-43a5-8d97-dd39691d1277', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'accepted', '00000000-0000-4000-8000-000000000002', '2026-12-24 19:36:25.962177+00', '2026-12-24 19:36:26.001348+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: published_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.published_games VALUES ('d5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000003', 'tiny-lanterns-xhvo4', 'Tiny Lanterns', 'A small board and a slow glow.', '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:lantern", "name": "Lantern", "emoji": true, "glyph": "🏮", "movement": {"leaps": [{"dc": 0, "dr": 1}, {"dc": 0, "dr": -1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}}]}', NULL, 3, 1, '2026-12-24 19:36:24.501576+00', '2026-12-24 19:36:24.552095+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000002', 'comet-clash-w83qg', 'Comet Clash', 'Bishops with a shorter fuse.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:comet"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:comet"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:comet", "name": "Comet", "emoji": true, "glyph": "☄️", "movement": {"slides": [{"dc": 1, "dr": 1, "max": 4}, {"dc": -1, "dr": 1, "max": 4}, {"dc": 1, "dr": -1, "max": 4}, {"dc": -1, "dr": -1, "max": 4}]}}]}', NULL, 4, 1, '2026-12-24 19:36:24.336411+00', '2026-12-24 19:36:24.413947+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000001', 'ferret-frenzy-snaci', 'Ferret Frenzy', 'Knights are gone. Ferrets hop in.', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:ferret"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:ferret"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": [{"id": "u:ferret", "name": "Ferret", "emoji": true, "glyph": "🦦", "movement": {"leaps": [{"dc": 0, "dr": 2}, {"dc": 0, "dr": -2}, {"dc": 2, "dr": 0}, {"dc": -2, "dr": 0}]}}]}', NULL, 5, 1, '2026-12-24 19:36:23.863565+00', '2026-12-24 19:36:24.305172+00', false, true, NULL, NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.published_games VALUES ('9f1bf646-5709-443f-ba50-52711a2f521d', '00000000-0000-4000-8000-000000000004', 'attack-show-jqppj', 'Attack Show', 'Every attack animation in one place. Tap a piece in your back two rows, then a target.', '{"cols": 9, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 8, "r": 0, "color": "w", "pieceId": "K"}, {"c": 8, "r": 7, "color": "b", "pieceId": "K"}, {"c": 0, "r": 0, "color": "w", "pieceId": "u:s-arrow"}, {"c": 0, "r": 1, "color": "w", "pieceId": "u:s-lightning"}, {"c": 0, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 0, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 0, "r": 7, "color": "b", "pieceId": "u:s-arrow"}, {"c": 0, "r": 6, "color": "b", "pieceId": "u:s-lightning"}, {"c": 1, "r": 0, "color": "w", "pieceId": "u:s-arrow-explosion"}, {"c": 1, "r": 1, "color": "w", "pieceId": "u:s-explosion"}, {"c": 1, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 1, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 1, "r": 7, "color": "b", "pieceId": "u:s-arrow-explosion"}, {"c": 1, "r": 6, "color": "b", "pieceId": "u:s-explosion"}, {"c": 2, "r": 0, "color": "w", "pieceId": "u:s-boulder"}, {"c": 2, "r": 1, "color": "w", "pieceId": "u:s-shark"}, {"c": 2, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 2, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 2, "r": 7, "color": "b", "pieceId": "u:s-boulder"}, {"c": 2, "r": 6, "color": "b", "pieceId": "u:s-shark"}, {"c": 3, "r": 0, "color": "w", "pieceId": "u:s-cannonball"}, {"c": 3, "r": 1, "color": "w", "pieceId": "u:s-fire"}, {"c": 3, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 3, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 3, "r": 7, "color": "b", "pieceId": "u:s-cannonball"}, {"c": 3, "r": 6, "color": "b", "pieceId": "u:s-fire"}, {"c": 4, "r": 0, "color": "w", "pieceId": "u:s-fireball"}, {"c": 4, "r": 1, "color": "w", "pieceId": "u:s-burst"}, {"c": 4, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 4, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 4, "r": 7, "color": "b", "pieceId": "u:s-fireball"}, {"c": 4, "r": 6, "color": "b", "pieceId": "u:s-burst"}, {"c": 5, "r": 0, "color": "w", "pieceId": "u:s-ice"}, {"c": 5, "r": 1, "color": "w", "pieceId": "u:c-chomp"}, {"c": 5, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 5, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 5, "r": 7, "color": "b", "pieceId": "u:s-ice"}, {"c": 5, "r": 6, "color": "b", "pieceId": "u:c-chomp"}, {"c": 6, "r": 0, "color": "w", "pieceId": "u:s-bolt"}, {"c": 6, "r": 1, "color": "w", "pieceId": "u:c-shark"}, {"c": 6, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 6, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 6, "r": 7, "color": "b", "pieceId": "u:s-bolt"}, {"c": 6, "r": 6, "color": "b", "pieceId": "u:c-shark"}, {"c": 7, "r": 0, "color": "w", "pieceId": "u:s-dagger"}, {"c": 7, "r": 1, "color": "w", "pieceId": "u:c-explosion"}, {"c": 7, "r": 4, "color": "b", "pieceId": "u:s-target"}, {"c": 7, "r": 3, "color": "w", "pieceId": "u:s-target"}, {"c": 7, "r": 7, "color": "b", "pieceId": "u:s-dagger"}, {"c": 7, "r": 6, "color": "b", "pieceId": "u:c-explosion"}], "customPieces": [{"fx": {"shot": "arrow"}, "id": "u:s-arrow", "name": "Arrow", "emoji": true, "glyph": "🏹", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "arrow-explosion"}, "id": "u:s-arrow-explosion", "name": "Exploding arrow", "emoji": true, "glyph": "🎇", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "boulder"}, "id": "u:s-boulder", "name": "Boulder", "emoji": true, "glyph": "🪨", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "cannonball"}, "id": "u:s-cannonball", "name": "Cannonball", "emoji": true, "glyph": "💣", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "fireball"}, "id": "u:s-fireball", "name": "Fireball", "emoji": true, "glyph": "🔥", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "ice"}, "id": "u:s-ice", "name": "Ice shard", "emoji": true, "glyph": "🧊", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "bolt"}, "id": "u:s-bolt", "name": "Magic bolt", "emoji": true, "glyph": "🔮", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "dagger"}, "id": "u:s-dagger", "name": "Dagger", "emoji": true, "glyph": "🗡️", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -4}, {"dc": 0, "dr": -5}]}, "timing": "replace"}}, {"fx": {"shot": "lightning"}, "id": "u:s-lightning", "name": "Lightning", "emoji": true, "glyph": "⚡", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -3}, {"dc": 0, "dr": -4}]}, "timing": "replace"}}, {"fx": {"shot": "explosion"}, "id": "u:s-explosion", "name": "Explosion", "emoji": true, "glyph": "💥", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -3}, {"dc": 0, "dr": -4}]}, "timing": "replace"}}, {"fx": {"shot": "shark"}, "id": "u:s-shark", "name": "Shark", "emoji": true, "glyph": "🦈", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -3}, {"dc": 0, "dr": -4}]}, "timing": "replace"}}, {"fx": {"shot": "fire"}, "id": "u:s-fire", "name": "Fire breath", "emoji": true, "glyph": "🐲", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -3}, {"dc": 0, "dr": -4}]}, "timing": "replace"}}, {"fx": {"shot": "burst"}, "id": "u:s-burst", "name": "Magic burst", "emoji": true, "glyph": "✨", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}]}, "facesForward": true, "rangedCapture": {"spec": {"leaps": [{"dc": 0, "dr": -3}, {"dc": 0, "dr": -4}]}, "timing": "replace"}}, {"fx": {"capture": "chomp"}, "id": "u:c-chomp", "name": "Chomper", "emoji": true, "glyph": "🐸", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -3}]}, "facesForward": true}, {"fx": {"capture": "shark"}, "id": "u:c-shark", "name": "Diver", "emoji": true, "glyph": "🐬", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -3}]}, "facesForward": true}, {"fx": {"capture": "explosion"}, "id": "u:c-explosion", "name": "Crasher", "emoji": true, "glyph": "☄️", "movement": {"leaps": [{"dc": 0, "dr": -1}, {"dc": 0, "dr": 1}, {"dc": 1, "dr": 0}, {"dc": -1, "dr": 0}, {"dc": 0, "dr": -3}]}, "facesForward": true}, {"id": "u:s-target", "name": "Target", "emoji": true, "glyph": "🎯", "immobile": true}]}', NULL, 2, 1, '2026-12-24 19:36:24.628321+00', '2026-12-24 19:36:24.665775+00', false, false, NULL, NULL) ON CONFLICT DO NOTHING;


--
-- Data for Name: game_comments; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_comments VALUES ('9df74e08-4f4d-4c3a-aef5-56a4ad09a44f', '13c3408e-4706-442d-86ac-ae3290958ec9', NULL, '00000000-0000-4000-8000-000000000005', 'Great fun on a phone.', '2026-12-24 19:36:23.957192+00', '2026-12-24 19:36:23.957192+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('29c69c54-5dc4-42e8-9afa-3d9ba3ced982', '06abd4e2-ff11-4e6d-b64b-3149d48b4648', NULL, '00000000-0000-4000-8000-000000000006', 'Lost twice, loved it.', '2026-12-24 19:36:24.413947+00', '2026-12-24 19:36:24.413947+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('3e3bfb0c-c9ac-42e3-8390-7af15242b022', 'd5f445bd-a24d-4b92-831d-ed0e51ab926c', NULL, '00000000-0000-4000-8000-000000000007', 'Short and mean. More please!', '2026-12-24 19:36:24.552095+00', '2026-12-24 19:36:24.552095+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_comments VALUES ('32393660-a0b6-4841-b0c6-a7cfcc00da9e', '9f1bf646-5709-443f-ba50-52711a2f521d', NULL, '00000000-0000-4000-8000-000000000008', 'The shark got me.', '2026-12-24 19:36:24.665775+00', '2026-12-24 19:36:24.665775+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: game_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.game_likes VALUES ('13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000004', '2026-12-24 19:36:23.88415+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:36:23.902392+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:36:23.916084+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:36:23.929786+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:36:23.94434+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:36:24.35197+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:36:24.367028+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:36:24.380095+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:36:24.396332+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:36:24.515045+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:36:24.528174+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('d5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:36:24.542228+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('9f1bf646-5709-443f-ba50-52711a2f521d', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:36:24.644059+00') ON CONFLICT DO NOTHING;
INSERT INTO public.game_likes VALUES ('9f1bf646-5709-443f-ba50-52711a2f521d', '00000000-0000-4000-8000-000000000008', '2026-12-24 19:36:24.655982+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: matches; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.matches VALUES ('ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {"X": 2}, "w": {"X": 2}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "A"}, {"c": 1, "r": 0, "color": "w", "pieceId": "D"}, {"c": 2, "r": 0, "color": "w", "pieceId": "W"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Z"}, {"c": 4, "r": 0, "color": "w", "pieceId": "G"}, {"c": 5, "r": 0, "color": "w", "pieceId": "W"}, {"c": 6, "r": 0, "color": "w", "pieceId": "D"}, {"c": 7, "r": 0, "color": "w", "pieceId": "A"}, {"c": 0, "r": 7, "color": "b", "pieceId": "A"}, {"c": 1, "r": 7, "color": "b", "pieceId": "D"}, {"c": 2, "r": 7, "color": "b", "pieceId": "W"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Z"}, {"c": 4, "r": 7, "color": "b", "pieceId": "L"}, {"c": 5, "r": 7, "color": "b", "pieceId": "W"}, {"c": 6, "r": 7, "color": "b", "pieceId": "D"}, {"c": 7, "r": 7, "color": "b", "pieceId": "A"}, {"c": 0, "r": 1, "color": "w", "pieceId": "S"}, {"c": 0, "r": 6, "color": "b", "pieceId": "S"}, {"c": 1, "r": 1, "color": "w", "pieceId": "S"}, {"c": 1, "r": 6, "color": "b", "pieceId": "S"}, {"c": 2, "r": 1, "color": "w", "pieceId": "S"}, {"c": 2, "r": 6, "color": "b", "pieceId": "S"}, {"c": 3, "r": 1, "color": "w", "pieceId": "S"}, {"c": 3, "r": 6, "color": "b", "pieceId": "S"}, {"c": 4, "r": 1, "color": "w", "pieceId": "S"}, {"c": 4, "r": 6, "color": "b", "pieceId": "S"}, {"c": 5, "r": 1, "color": "w", "pieceId": "S"}, {"c": 5, "r": 6, "color": "b", "pieceId": "S"}, {"c": 6, "r": 1, "color": "w", "pieceId": "S"}, {"c": 6, "r": 6, "color": "b", "pieceId": "S"}, {"c": 7, "r": 1, "color": "w", "pieceId": "S"}, {"c": 7, "r": 6, "color": "b", "pieceId": "S"}], "customPieces": []}', 'The Menagerie', '3day', 'active', 'link', 'w', 'w', 259200000, 259200000, '2026-12-24 19:36:25.828+00', NULL, NULL, false, 'TD1R-CLTJGF_H5_h', '2026-12-24 19:36:25.535589+00', '2026-12-24 19:36:25.558+00', NULL, '2026-12-24 19:36:25.846845+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('87e9347f-28b9-42d8-af93-951c4d5c7163', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599936, 599934, '2026-12-24 19:36:25.298+00', 'b', 'checkmate', false, 'S1OIM5-USnSfVqDh', '2026-12-24 19:36:25.032982+00', '2026-12-24 19:36:25.065+00', '2026-12-24 19:36:25.298+00', '2026-12-24 19:36:25.30904+00', NULL, true, true) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('22713803-abe8-46e2-835c-7908207c8581', '00000000-0000-4000-8000-000000000004', NULL, '{"cols": 6, "rows": 6, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 5, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "B"}, {"c": 1, "r": 5, "color": "b", "pieceId": "B"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 5, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 5, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "B"}, {"c": 4, "r": 5, "color": "b", "pieceId": "B"}, {"c": 5, "r": 0, "color": "w", "pieceId": "R"}, {"c": 5, "r": 5, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 4, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 4, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 4, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 4, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 4, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 4, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Mini', '3day', 'open', 'public', 'w', 'w', 259200000, 259200000, NULL, NULL, NULL, false, 'pFG9JD21Zcc9F_Om', '2026-12-24 19:36:25.860263+00', NULL, NULL, '2026-12-24 19:36:25.860263+00', '2026-12-27 19:36:25.857+00', false, false) ON CONFLICT DO NOTHING;
INSERT INTO public.matches VALUES ('13067d3a-7573-471b-a439-623b7bd1d8ea', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '{"cols": 8, "rows": 8, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "R"}, {"c": 0, "r": 7, "color": "b", "pieceId": "R"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 7, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "B"}, {"c": 2, "r": 7, "color": "b", "pieceId": "B"}, {"c": 3, "r": 0, "color": "w", "pieceId": "Q"}, {"c": 3, "r": 7, "color": "b", "pieceId": "Q"}, {"c": 4, "r": 0, "color": "w", "pieceId": "K"}, {"c": 4, "r": 7, "color": "b", "pieceId": "K"}, {"c": 5, "r": 0, "color": "w", "pieceId": "B"}, {"c": 5, "r": 7, "color": "b", "pieceId": "B"}, {"c": 6, "r": 0, "color": "w", "pieceId": "N"}, {"c": 6, "r": 7, "color": "b", "pieceId": "N"}, {"c": 7, "r": 0, "color": "w", "pieceId": "R"}, {"c": 7, "r": 7, "color": "b", "pieceId": "R"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 6, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 6, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 6, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 6, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 6, "color": "b", "pieceId": "P"}, {"c": 5, "r": 1, "color": "w", "pieceId": "P"}, {"c": 5, "r": 6, "color": "b", "pieceId": "P"}, {"c": 6, "r": 1, "color": "w", "pieceId": "P"}, {"c": 6, "r": 6, "color": "b", "pieceId": "P"}, {"c": 7, "r": 1, "color": "w", "pieceId": "P"}, {"c": 7, "r": 6, "color": "b", "pieceId": "P"}], "customPieces": []}', 'Classic Chess', '10min', 'finished', 'link', 'w', 'w', 599948, 599941, '2026-12-24 19:36:25.501+00', 'b', 'checkmate', false, 'XqOeuTX4YLPHseU1', '2026-12-24 19:36:25.321917+00', '2026-12-24 19:36:25.346+00', '2026-12-24 19:36:25.501+00', '2026-12-24 19:36:25.510045+00', NULL, true, true) ON CONFLICT DO NOTHING;


--
-- Data for Name: match_chat_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_events; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: match_moves; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.match_moves VALUES ('820f5f23-74d3-407d-9bc5-bec82bb4e721', '87e9347f-28b9-42d8-af93-951c4d5c7163', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599968, '2026-12-24 19:36:25.207305+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('228a6e82-0ada-4d60-bc54-11ce659f56b6', '87e9347f-28b9-42d8-af93-951c4d5c7163', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599963, '2026-12-24 19:36:25.243429+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('bf2d4e87-5c9e-4b99-8a51-a90e5b42e837', '87e9347f-28b9-42d8-af93-951c4d5c7163', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599936, '2026-12-24 19:36:25.27536+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('466a7f37-a5c9-48b1-8492-ad9a8bfea2df', '87e9347f-28b9-42d8-af93-951c4d5c7163', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 599934, '2026-12-24 19:36:25.302896+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('478015b1-ecde-4ddb-8e78-7db475e9881f', '13067d3a-7573-471b-a439-623b7bd1d8ea', 0, '{"to": {"c": 5, "r": 2}, "from": {"c": 5, "r": 1}, "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599979, '2026-12-24 19:36:25.415727+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('031ab772-9e85-448d-816c-3aeaf1d0f788', '13067d3a-7573-471b-a439-623b7bd1d8ea', 1, '{"to": {"c": 4, "r": 4}, "from": {"c": 4, "r": 6}, "kind": "double", "piece": {"id": "P", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599971, '2026-12-24 19:36:25.444204+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('a97cdfd1-df71-4fc8-91f1-c5c107c25381', '13067d3a-7573-471b-a439-623b7bd1d8ea', 2, '{"to": {"c": 6, "r": 3}, "from": {"c": 6, "r": 1}, "kind": "double", "piece": {"id": "P", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000003', 599948, '2026-12-24 19:36:25.475621+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('ba66b9e3-b289-4351-9ccf-45affa1d10b8', '13067d3a-7573-471b-a439-623b7bd1d8ea', 3, '{"to": {"c": 7, "r": 3}, "from": {"c": 3, "r": 7}, "piece": {"id": "Q", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 599941, '2026-12-24 19:36:25.505101+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('454929b3-9e9b-40f4-9ed4-b404969757da', 'ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', 0, '{"to": {"c": 0, "r": 2}, "from": {"c": 0, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:36:25.623708+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('f1b6d975-11f6-41c4-9029-f6bc82a4ac0b', 'ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', 1, '{"to": {"c": 0, "r": 5}, "from": {"c": 0, "r": 6}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:36:25.667282+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('18d4a79a-30da-4877-9706-a5fb7040faff', 'ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', 2, '{"to": {"c": 1, "r": 2}, "from": {"c": 1, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:36:25.711589+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('c81b0d3b-0dcb-4c2c-956c-8b5fb6d8cf81', 'ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', 3, '{"to": {"c": 0, "r": 4}, "from": {"c": 0, "r": 5}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:36:25.747922+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('2cdd3d0c-76ae-45d9-ab2c-aaa35c215d7b', 'ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', 4, '{"to": {"c": 2, "r": 2}, "from": {"c": 2, "r": 1}, "piece": {"id": "S", "color": "w"}, "captured": null}', '00000000-0000-4000-8000-000000000001', 259200000, '2026-12-24 19:36:25.791717+00') ON CONFLICT DO NOTHING;
INSERT INTO public.match_moves VALUES ('eff3ac7d-a128-417c-b200-2c488f1237ee', 'ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', 5, '{"to": {"c": 0, "r": 3}, "from": {"c": 0, "r": 4}, "piece": {"id": "S", "color": "b"}, "captured": null}', '00000000-0000-4000-8000-000000000002', 259200000, '2026-12-24 19:36:25.841856+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.notifications VALUES ('63503341-2298-4bbf-a616-4559b7a5720f', '00000000-0000-4000-8000-000000000001', 'variant_promoted', 'Your variant "Ferret Frenzy" is now a signature variant!', 'An admin promoted your variant into the signature collection. Players can now discover it on the home page.', '/g/ferret-frenzy-snaci', '{"target_id": "13c3408e-4706-442d-86ac-ae3290958ec9", "target_name": "Ferret Frenzy", "target_slug": "ferret-frenzy-snaci", "target_type": "variant"}', NULL, '2026-12-24 19:36:24.31773+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('4d7bc3f7-6301-4dfd-9ea3-4319c023294a', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', 'Tap to start "Classic Chess".', '/multiplayer/87e9347f-28b9-42d8-af93-951c4d5c7163', '{}', NULL, '2026-12-24 19:36:25.074094+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('d8bfd7ae-67bb-4b9f-8f21-653a19b62ab3', '00000000-0000-4000-8000-000000000003', 'match_joined', 'Test Player joined your game', 'Tap to start "Classic Chess".', '/multiplayer/13067d3a-7573-471b-a439-623b7bd1d8ea', '{}', NULL, '2026-12-24 19:36:25.354594+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('97389518-3850-45ee-86fd-29419e713315', '00000000-0000-4000-8000-000000000001', 'match_joined', 'Mossy Rook joined your game', '"The Menagerie" has started.', '/multiplayer/ae6ecd3f-7f3b-4e03-b48f-aba4c7827fce', '{}', NULL, '2026-12-24 19:36:25.566049+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('57d277ae-ddf1-49ee-abc8-ee9985b5b88f', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:36:26.38175+00') ON CONFLICT DO NOTHING;
INSERT INTO public.notifications VALUES ('558da81c-ec22-4f1e-9736-a743158be5e2', '00000000-0000-4000-8000-000000000009', 'support_message', 'Support: I have an idea', 'Could we have a longer clock?', '/admin/reports?tab=support', '{}', NULL, '2026-12-24 19:36:26.38175+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: piece_ability_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: piece_likes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.piece_likes VALUES ('25c2aef4-5114-4027-a7b4-b5c65efd4616', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:36:23.473276+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('9eb55a56-e7b2-46b3-b9bc-af6335fb1ce9', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:36:23.525714+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('9eb55a56-e7b2-46b3-b9bc-af6335fb1ce9', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:36:23.537646+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('a1a373d2-9e93-4e0d-a0e6-23addccff642', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:36:23.581192+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('a1a373d2-9e93-4e0d-a0e6-23addccff642', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:36:23.593625+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('a1a373d2-9e93-4e0d-a0e6-23addccff642', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:36:23.607127+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('d2cd9e12-a34f-412e-a77a-73201a3cf573', '00000000-0000-4000-8000-000000000005', '2026-12-24 19:36:23.643844+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('d2cd9e12-a34f-412e-a77a-73201a3cf573', '00000000-0000-4000-8000-000000000006', '2026-12-24 19:36:23.65306+00') ON CONFLICT DO NOTHING;
INSERT INTO public.piece_likes VALUES ('d2cd9e12-a34f-412e-a77a-73201a3cf573', '00000000-0000-4000-8000-000000000007', '2026-12-24 19:36:23.662463+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: play_notice_log; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profile_favorites; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000001', 'test_player', 'Test Player', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000002', 'mossy_rook', 'Mossy Rook', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000003', 'penny_forks', 'Penny Forks', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000004', 'quiet_otter', 'Quiet Otter', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000005', 'sir_blunder', 'Sir Blunder', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000006', 'nightowl64', 'Night Owl', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000007', 'gambit_gus', 'Gambit Gus', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000008', 'zugzwanda', 'Zugzwanda', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000009', 'test_boss', 'Test Boss', '2026-12-24 19:36:16.511358+00', '2026-12-24 19:36:16.517855+00', true, NULL, NULL, '2026-12-24', '2026-12-24 19:36:16.517855+00', '2026-12-24', true, false, false, true, NULL, '2026-12-24 19:36:16.517855+00', false, NULL, false, true, '2026-12-24 19:36:16.517855+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: push_subscriptions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: rate_limits; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.rate_limits VALUES ('support:648526b7a08ba46726be5d22ad2528e6', '2026-12-24 19:36:26.313104+00', 1) ON CONFLICT DO NOTHING;
INSERT INTO public.rate_limits VALUES ('support:all', '2026-12-24 19:36:26.320662+00', 1) ON CONFLICT DO NOTHING;


--
-- Data for Name: ratings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solo_games; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.solo_games VALUES ('7b1a40fd-b831-4da8-b0f9-15221ccad493', '00000000-0000-4000-8000-000000000001', '5x5', '{"cols": 5, "rows": 5, "reserves": {"b": {}, "w": {}}, "placements": [{"c": 0, "r": 0, "color": "w", "pieceId": "N"}, {"c": 0, "r": 4, "color": "b", "pieceId": "N"}, {"c": 1, "r": 0, "color": "w", "pieceId": "N"}, {"c": 1, "r": 4, "color": "b", "pieceId": "N"}, {"c": 2, "r": 0, "color": "w", "pieceId": "K"}, {"c": 2, "r": 4, "color": "b", "pieceId": "K"}, {"c": 3, "r": 0, "color": "w", "pieceId": "N"}, {"c": 3, "r": 4, "color": "b", "pieceId": "N"}, {"c": 4, "r": 0, "color": "w", "pieceId": "N"}, {"c": 4, "r": 4, "color": "b", "pieceId": "N"}, {"c": 0, "r": 1, "color": "w", "pieceId": "P"}, {"c": 0, "r": 3, "color": "b", "pieceId": "P"}, {"c": 1, "r": 1, "color": "w", "pieceId": "P"}, {"c": 1, "r": 3, "color": "b", "pieceId": "P"}, {"c": 2, "r": 1, "color": "w", "pieceId": "P"}, {"c": 2, "r": 3, "color": "b", "pieceId": "P"}, {"c": 3, "r": 1, "color": "w", "pieceId": "P"}, {"c": 3, "r": 3, "color": "b", "pieceId": "P"}, {"c": 4, "r": 1, "color": "w", "pieceId": "P"}, {"c": 4, "r": 3, "color": "b", "pieceId": "P"}], "customPieces": []}', 'easy', 'w', 'w', 'resign', '[{"to": {"c": 1, "r": 2}, "from": {"c": 0, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 2}, "from": {"c": 2, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 4, "r": 2}, "from": {"c": 3, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 1}, "from": {"c": 1, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 0}, "piece": {"id": "N", "color": "w"}, "captured": null}, {"to": {"c": 0, "r": 2}, "from": {"c": 1, "r": 3}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "N", "color": "w"}}, {"to": {"c": 3, "r": 0}, "from": {"c": 2, "r": 0}, "piece": {"id": "K", "color": "w"}, "captured": null}, {"to": {"c": 1, "r": 1}, "from": {"c": 0, "r": 2}, "piece": {"id": "P", "color": "b"}, "captured": {"id": "P", "color": "w"}}]', 8, '2026-12-24 19:36:25.928576+00', '2026-12-24 19:36:25.928576+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: support_messages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.support_messages VALUES ('ca7b0c70-9742-4742-beb3-ec5022ac9797', '00000000-0000-4000-8000-000000000006', 'idea', 'Could we have a longer clock?', NULL, 'open', '2026-12-24 19:36:26.336164+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: topic_suggestions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.user_roles VALUES ('ce8bddcc-6fd4-4681-b02b-5d8715180215', '035eb47e-13fd-4abd-8658-9ad7709cd3c6', 'admin', '2026-12-24 19:36:14.028568+00') ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles VALUES ('3af85df6-8676-4b55-acb4-b70138059d0f', '00000000-0000-4000-8000-000000000009', 'admin', '2026-12-24 19:36:16.51926+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: variant_plays; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.variant_plays VALUES ('ef6d965c-cd64-4943-8cb6-ddbba43d809e', '13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:36:24.041495+00', '2026-12-24 19:36:24.041495+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('f77ea218-ff52-4d23-b630-4d08246d75cf', '13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:36:24.05579+00', '2026-12-24 19:36:24.05579+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('cac86c92-a060-4058-84ee-13ea212b0805', '13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:36:24.011117+00', '2026-12-24 19:36:24.084149+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('0b88fe9d-e42b-49a0-8bb1-65a874a82bb5', '13c3408e-4706-442d-86ac-ae3290958ec9', '00000000-0000-4000-8000-000000000005', 2, '2026-12-24 19:36:24.025785+00', '2026-12-24 19:36:24.100582+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('603496a1-e0aa-4c4f-9c2a-e546932aa6bd', '06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:36:24.444873+00', '2026-12-24 19:36:24.444873+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('727e79e2-b9ef-4835-b2d8-168131d281d9', '06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:36:24.459145+00', '2026-12-24 19:36:24.459145+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('91512930-90e7-4ef6-bd51-3f58ea348d3c', '06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:36:24.47248+00', '2026-12-24 19:36:24.47248+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('6b431644-2019-4cb2-8d24-a3ca6f204cec', '06abd4e2-ff11-4e6d-b64b-3149d48b4648', '00000000-0000-4000-8000-000000000004', 2, '2026-12-24 19:36:24.431228+00', '2026-12-24 19:36:24.484166+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('b2c0e6a6-bd71-4f28-aaf9-4ab9c200c3ad', 'd5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:36:24.566712+00', '2026-12-24 19:36:24.566712+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('acd0c7e2-fd1d-476a-9dc6-94a6f8679448', 'd5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:36:24.582968+00', '2026-12-24 19:36:24.582968+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('f641385a-ceed-498b-ae3f-e07648022d12', 'd5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:36:24.596793+00', '2026-12-24 19:36:24.596793+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('a2112980-282b-4981-a4c4-f49c7cdeb5f5', 'd5f445bd-a24d-4b92-831d-ed0e51ab926c', '00000000-0000-4000-8000-000000000007', 1, '2026-12-24 19:36:24.612191+00', '2026-12-24 19:36:24.612191+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('cd6e2cec-41d9-48b2-8f2e-f3c3b86a9725', '9f1bf646-5709-443f-ba50-52711a2f521d', '00000000-0000-4000-8000-000000000004', 1, '2026-12-24 19:36:24.67966+00', '2026-12-24 19:36:24.67966+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('760a5656-c772-4168-8171-f86270ab1062', '9f1bf646-5709-443f-ba50-52711a2f521d', '00000000-0000-4000-8000-000000000005', 1, '2026-12-24 19:36:24.692555+00', '2026-12-24 19:36:24.692555+00') ON CONFLICT DO NOTHING;
INSERT INTO public.variant_plays VALUES ('06d3d7a0-3289-4a3a-8527-f1b8bbc754bb', '9f1bf646-5709-443f-ba50-52711a2f521d', '00000000-0000-4000-8000-000000000006', 1, '2026-12-24 19:36:24.705207+00', '2026-12-24 19:36:24.705207+00') ON CONFLICT DO NOTHING;


--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- Data for Name: objects; Type: TABLE DATA; Schema: storage; Owner: -
--



--
-- PostgreSQL database dump complete
--



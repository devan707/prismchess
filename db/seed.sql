-- Example data for drafts. Every person, game and post here is invented.

-- Login: demo@example.com / prism-draft-demo

SET search_path = public, extensions;

INSERT INTO auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new)
VALUES ('00000000-0000-0000-0000-000000000000','00000000-0000-4000-8000-000000000001','authenticated','authenticated','demo@example.com',extensions.crypt('prism-draft-demo',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"name":"Demo Player"}',now()-interval '30 days',now(),'','','','');
INSERT INTO auth.identities (id,user_id,provider,provider_id,identity_data,created_at,updated_at)
VALUES (gen_random_uuid(),'00000000-0000-4000-8000-000000000001','email','00000000-0000-4000-8000-000000000001','{"email":"demo@example.com","email_verified":true,"sub":"00000000-0000-4000-8000-000000000001"}',now(),now());

INSERT INTO auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new)
VALUES ('00000000-0000-0000-0000-000000000000','00000000-0000-4000-8000-000000000002','authenticated','authenticated','viktor@example.com',extensions.crypt('prism-draft-demo',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"name":"Viktor"}',now()-interval '29 days',now(),'','','','');
INSERT INTO auth.identities (id,user_id,provider,provider_id,identity_data,created_at,updated_at)
VALUES (gen_random_uuid(),'00000000-0000-4000-8000-000000000002','email','00000000-0000-4000-8000-000000000002','{"email":"viktor@example.com","email_verified":true,"sub":"00000000-0000-4000-8000-000000000002"}',now(),now());

-- A sign-up already makes the profile, with a name to change.

INSERT INTO public.profiles (id,username,display_name,onboarded,age_confirmed,tos_version,tos_accepted_at,privacy_version) VALUES ('00000000-0000-4000-8000-000000000001','demo_player','Demo Player',true,true,'2026-12-30',now(),'2026-12-28')
ON CONFLICT (id) DO UPDATE SET username=EXCLUDED.username,display_name=EXCLUDED.display_name,onboarded=true,age_confirmed=true,tos_version=EXCLUDED.tos_version,tos_accepted_at=EXCLUDED.tos_accepted_at,privacy_version=EXCLUDED.privacy_version;

INSERT INTO public.profiles (id,username,display_name,onboarded,age_confirmed,tos_version,tos_accepted_at,privacy_version) VALUES ('00000000-0000-4000-8000-000000000002','viktor_h','Viktor Halvorsen',true,true,'2026-12-30',now(),'2026-12-28')
ON CONFLICT (id) DO UPDATE SET username=EXCLUDED.username,display_name=EXCLUDED.display_name,onboarded=true,age_confirmed=true,tos_version=EXCLUDED.tos_version,tos_accepted_at=EXCLUDED.tos_accepted_at,privacy_version=EXCLUDED.privacy_version;

INSERT INTO public.custom_pieces (id,author_id,slug,name,description,def,visibility,movement_summary,created_at) VALUES
('07000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','prism-glider','Prism Glider','Slides along the diagonals, up to three squares.','{"id": "u:prismglider", "name": "Prism Glider", "glyph": "\u25c6", "facesForward": true, "options": [{"steps": [{"direction": {"kind": "absolute", "dir": "any-diag"}, "distance": 3, "jumps": false, "captures": true}], "kind": "move-or-capture", "condition": "none"}]}'::jsonb,'public','Up to three squares diagonally.',now()-interval '20 days'),
('07000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','ember-sentry','Ember Sentry','Guards the king by one or two straight steps.','{"id": "u:embersentry", "name": "Ember Sentry", "glyph": "\u25b2", "facesForward": true, "options": [{"steps": [{"direction": {"kind": "absolute", "dir": "any-orth"}, "distance": 2, "jumps": false, "captures": true}], "kind": "move-or-capture", "condition": "none"}]}'::jsonb,'public','One or two squares straight.',now()-interval '3 days');

INSERT INTO public.published_games (id,author_id,slug,name,description,design,cover_url,created_at) VALUES
('08000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','cavalry-walls','Cavalry at the Walls','Knights stand where the bishops were, so the walls don''t stop anyone.',(SELECT jsonb_build_object('rows',8,'cols',8,'reserves','{"w":{},"b":{}}'::jsonb,'customPieces','[]'::jsonb,'placements',jsonb_agg(jsonb_build_object('color',side,'pieceId',piece,'r',r,'c',c)))
 FROM generate_series(0,7) c, LATERAL (VALUES ('w',substr('RNNQKNNR',c+1,1),0),('b',substr('RNNQKNNR',c+1,1),7),('w','P',1),('b','P',6)) x(side,piece,r)),'/__l5e/assets-v1/7c2a6511-6744-463c-a70d-471a9088aa9d/siege.jpg',now()-interval '2 days'),
('08000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','the-long-road','The Long Road','A narrow board, six by seven. Everyone meets in the middle fast.',(SELECT jsonb_build_object('rows',7,'cols',6,'reserves','{"w":{},"b":{}}'::jsonb,'customPieces','[]'::jsonb,'placements',jsonb_agg(jsonb_build_object('color',side,'pieceId',piece,'r',r,'c',c)))
 FROM generate_series(0,5) c, LATERAL (VALUES ('w',substr('RNKQNR',c+1,1),0),('b',substr('RNKQNR',c+1,1),6),('w','P',1),('b','P',5)) x(side,piece,r)),'/__l5e/assets-v1/3b53aa30-92e4-44b3-80d4-a6ca5e001637/court.jpg',now()-interval '25 days');

-- A new game waits for its maker to publish it. Only the database's owner may do that here.
UPDATE public.published_games SET cover_draft=false, is_hidden=false WHERE id IN ('08000000-0000-4000-8000-000000000001','08000000-0000-4000-8000-000000000002');

INSERT INTO public.forum_topics (id,author_id,title,body,category,shared_piece_id,created_at,last_activity_at) VALUES
('14000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','What was the first piece you made?','Mine only moved backwards. I still like it.','general',NULL,now()-interval '9 days',now()-interval '1 day'),
('14000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','Is the Ember Sentry too strong?','I gave it two steps instead of one. Try it and tell me.','general','07000000-0000-4000-8000-000000000002',now()-interval '3 days',now()-interval '3 days');

INSERT INTO public.forum_replies (topic_id,author_id,body,created_at) VALUES ('14000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','A rook that could jump once. Nobody wanted to play me again.',now()-interval '1 day');

INSERT INTO public.announcements (id,title,body,kind,pinned,active,published_at,created_by) VALUES ('16000000-0000-4000-8000-000000000001','An example announcement','This is where news about Prism Chess shows up.','update',false,true,now()-interval '1 day','00000000-0000-4000-8000-000000000001');

-- A game from another site that the team featured.
INSERT INTO public.forum_topics (id,author_id,title,body,category,stage,outside_url,made_by,is_featured,created_at,last_activity_at) VALUES
('14000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002','Hex Garden, chess on a honeycomb','An example of a game from another site. Three bishops each, and no corners to hide in.','showcase','elsewhere','https://example.com/hex-garden','Viktor Halvorsen',true,now()-interval '40 days',now()-interval '40 days');

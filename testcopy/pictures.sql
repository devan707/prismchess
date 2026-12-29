-- Made-up examples for the staff page. The files are in testcopy/pics.
INSERT INTO public.use_limits (what, seconds, most) VALUES ('pictures_turned_down', 86400, 50), ('pictures_waiting', 86400, 60) ON CONFLICT DO NOTHING;
INSERT INTO public.art_uploads (id, owner_id, kind, target_id, path, status, bytes, created_at, reviewed_at, verdict, verdict_kind, verdict_reason, looks_like, failed_checks, next_check_at, second_look_at)
SELECT ('00000000-0000-4000-8000-0000000a0' || n)::uuid, o, 'look', o, o || '/look-' || f || '.png', s, 1000, now() - m * interval '1 minute', CASE WHEN s <> 'pending' THEN now() END, v, k, r, l, t, now() + a * interval '1 minute', CASE WHEN asked THEN now() END
FROM (VALUES
  ('001', '00000000-0000-4000-8000-000000000002'::uuid, 'drip', 'pending', 50, 'unsure', 'blood', 'dark red drips on a blade and below it', NULL, 0, NULL::int, false),
  ('002', '00000000-0000-4000-8000-000000000003'::uuid, 'sign', 'pending', 90, 'no', 'private', 'a sign with a phone number and a street address', NULL, 0, NULL, true),
  ('003', '00000000-0000-4000-8000-000000000001'::uuid, 'wolf', 'pending', 8, 'failed', NULL, 'it took too long', NULL, 1, 4, false),
  ('004', '00000000-0000-4000-8000-000000000001'::uuid, 'jar', 'rejected', 120, 'no', 'drugs', 'a jar labelled as weed for sale', NULL, 0, NULL, false),
  ('005', '00000000-0000-4000-8000-000000000002'::uuid, 'wizard', 'approved', 200, 'fine', NULL, 'an old wizard in a hat with a glowing crystal', 'Gandalf (The Lord of the Rings)', 0, NULL, false)
) x(n, o, f, s, m, v, k, r, l, t, a, asked);
INSERT INTO public.notifications (user_id, kind, title, body, link) VALUES ('00000000-0000-4000-8000-000000000001', 'art_reviewed', 'Your picture isn''t up',
  'Our automatic check saw drugs in your picture for a piece in your game. Did it get that wrong? Tap here and a person will look.', '/house-rules?picture=00000000-0000-4000-8000-0000000a0004');

-- Test copy only: a made-up piece to try the exact distance switch on, and made-up requests for the staff list.
INSERT INTO public.custom_pieces (author_id, slug, name, description, def, visibility) VALUES
  ('00000000-0000-4000-8000-000000000001', 'strider-test', 'Strider', 'A bishop with long straight steps.',
   '{"id":"u:strider","name":"Strider","glyph":"🦓","emoji":true,"facesForward":true,"description":"A bishop with long straight steps.","options":[{"kind":"move-or-capture","condition":"none","steps":[{"direction":{"kind":"absolute","dir":"any-diag"},"distance":"unlimited","jumps":false,"captures":true}]},{"kind":"move-or-capture","condition":"none","steps":[{"direction":{"kind":"absolute","dir":"any-orth"},"distance":2,"jumps":false,"captures":true}]}]}', 'public'),
  ('00000000-0000-4000-8000-000000000003', 'hidden-lamp-test', 'Hidden Lamp', '', '{"id":"u:lamp","name":"Hidden Lamp","glyph":"🏮","emoji":true,"facesForward":true,"options":[]}', 'private');
INSERT INTO public.piece_ability_requests (piece_id, author_id, request_text, status, created_at, reviewed_at)
  SELECT p.id, a::uuid, t, s, now() - h * interval '1 hour', CASE WHEN s <> 'pending' THEN now() - interval '1 hour' END
  FROM (VALUES
    ('hidden-lamp-test', '00000000-0000-4000-8000-000000000003', 'Lights up the squares next to it, so nothing can hide there.', 'pending', 2),
    ('hidden-lamp-test', '00000000-0000-4000-8000-000000000003', 'It glows when it takes a piece.', 'pending', 30),
    ('comet-7mncn', '00000000-0000-4000-8000-000000000002', 'Leaves a trail behind it.', 'pending', 40),
    (NULL, '00000000-0000-4000-8000-000000000005', 'A board that looks like a night sky.', 'pending', 50),
    ('ferret-xzn9f', '00000000-0000-4000-8000-000000000001', 'Digs under one piece per game.', 'answered', 60)
  ) v(slug, a, t, s, h) LEFT JOIN public.custom_pieces p ON p.slug = v.slug;

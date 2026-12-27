-- Made-up standings, so every level shows somewhere. Test copy only.
set session_replication_role = replica;
-- Test Player: 8 wins and 2 losses on earlier days, one short of Level 4.
insert into solo_games(user_id, design_name, design, difficulty, human_color, result, result_reason, moves, ply_count, ended_at, created_at)
  select '00000000-0000-4000-8000-000000000001', 'Classic Chess', '{"rows":8,"cols":8,"placements":[]}', 'easy', 'w', case when i in (3, 7) then 'b' else 'w' end, 'checkmate', '[]', 44, t, t
    from generate_series(1, 9) i, lateral (select now() - i * interval '1 day' as t) x;
insert into game_people(game_id, who) select id, 'made-up-' || i from published_games, generate_series(1, 12) i where slug in ('ferret-frenzy-p4rnq', 'the-knight-before-christmas-test');
insert into game_people(game_id, who) select id, 'made-up-' || i from published_games, generate_series(1, 140) i where slug = 'made-up-3';
set session_replication_role = origin;
insert into player_levels(user_id) select id from profiles on conflict do nothing;
update player_levels l set plays = n, shown_plays = n, noticed_plays = n from (values (2, 700), (3, 30), (4, 130), (5, 4), (6, 2600), (7, 9), (8, 330)) v(who, n)
  where l.user_id = ('00000000-0000-4000-8000-00000000000' || v.who)::uuid;
select refresh_player(user_id, 0, true) from player_levels;
-- Exactly 2 points to go, whatever else is in the seed.
update player_levels set plays = plays + greatest(0, (148 - points) / 2) where user_id = '00000000-0000-4000-8000-000000000001';
select refresh_player(user_id, 0, true) from player_levels;
update player_levels set told = sources, told_level = level, shown_plays = plays, noticed_plays = plays;
insert into player_badges(user_id, badge, earned_at) values ('00000000-0000-4000-8000-000000000002', 'found-a-bug', now() - interval '3 days') on conflict do nothing;
-- Penny has won The Escape on her account, to see the realm's map signed in.
insert into player_badges(user_id, badge) values ('00000000-0000-4000-8000-000000000003', 'the-escape-normal') on conflict do nothing;
insert into notifications(user_id, kind, title, body, link, created_at) values
  ('00000000-0000-4000-8000-000000000001', 'new_badge', 'New badge: Played by 10', '10 people play your game', '/badges', now() - interval '2 hours'),
  ('00000000-0000-4000-8000-000000000001', 'made_played', 'Your game was played 6 times. +12', 'Ferret Frenzy', '/g/ferret-frenzy-p4rnq', now() - interval '2 hours');

-- The old welcome note would cover the first page someone opens.
update announcements set active = false;
update profiles p set avatar = v.a from (values (1, 'piece:w:animals/fox'), (2, 'piece:b:animals/raven'), (3, 'piece:w:animals/frog'), (4, 'piece:b:animals/owl'), (5, 'piece:w:medieval-and-war/jester'), (6, 'piece:b:animals/lion'), (7, 'piece:w:medieval-and-war/plumed-helmet')) v(n, a)
  where p.id = ('00000000-0000-4000-8000-00000000000' || v.n)::uuid;

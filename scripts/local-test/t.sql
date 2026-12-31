\set ON_ERROR_STOP 1
\set A '\'a0000000-0000-4000-8000-00000000000a\''
\set B '\'b0000000-0000-4000-8000-00000000000b\''
\set F '\'f0f0f0f0-0000-4000-8000-000000000001\''
\set P '\'/api/public/piece-img/a0000000-0000-4000-8000-00000000000a/piece-one.png\''
begin;
insert into auth.users(id,email) values (:A,'Ann@example.test'),(:B,'b@example.test');
insert into auth.identities(user_id,provider) values (:A,'email');
update profiles set username='ann', display_name='Ann', onboarded=true where id=:A;
update profiles set username='ben', display_name='Ben', onboarded=true where id=:B;
insert into custom_pieces(id,author_id,slug,name,def,visibility,wish,image_url) values
 ('c0000000-0000-4000-8000-000000000001',:A,'pub','Pub','{"id":"u:1"}','public','my secret wish',:P),
 ('c0000000-0000-4000-8000-000000000002',:A,'priv','Priv','{"id":"u:2"}','private',null,'/api/public/piece-img/a0000000-0000-4000-8000-00000000000a/piece-two.png');
insert into art_uploads(owner_id,kind,target_id,path,status,bytes) values
 (:A,'piece','c0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a/piece-one.png','approved',1),
 (:A,'piece','c0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-00000000000a/piece-two.png','approved',1),
 (:A,'avatar',:A,'a0000000-0000-4000-8000-00000000000a/avatar-x.png','approved',1);
insert into published_games(id,author_id,slug,name,description,design) values ('d0000000-0000-4000-8000-000000000001',:A,'g1','G1','','{}'),('d0000000-0000-4000-8000-000000000002',:B,'g2','G2','',jsonb_build_object('customPieces',jsonb_build_array(jsonb_build_object('imageUrl',:P))));
insert into matches(id,host_id,guest_id,design,design_name,time_control,status,visibility,host_color,turn,result,result_reason,white_time_ms,black_time_ms) values
 ('e0000000-0000-4000-8000-000000000001',:A,:B,'{}','x','3day','finished','link','w','w','w','resign',1,1),
 ('e0000000-0000-4000-8000-000000000002',:B,:A,'{}','x','3day','finished','link','w','w','w','resign',1,1),
 ('e0000000-0000-4000-8000-000000000003',:A,null,'{}','x','3day','open','link','w','w',null,null,1,1);
insert into match_moves(match_id,ply,move,actor_id,time_left_ms) values ('e0000000-0000-4000-8000-000000000001',1,'{}',:A,1),('e0000000-0000-4000-8000-000000000001',2,'{}',:B,1);
insert into forum_topics(id,author_id,title,body) values ('70000000-0000-4000-8000-000000000001',:A,'Hello all','hi');
insert into forum_replies(topic_id,author_id,body) values ('70000000-0000-4000-8000-000000000001',:B,'hey'),('70000000-0000-4000-8000-000000000001',:A,'yo');
insert into game_comments(game_id,author_id,body) values ('d0000000-0000-4000-8000-000000000002',:A,'nice');
insert into dm_threads(id,user_a,user_b) values ('80000000-0000-4000-8000-000000000001',:A,:B);
insert into dm_messages(thread_id,sender_id,body) values ('80000000-0000-4000-8000-000000000001',:A,'psst');
insert into friendships(user_a,user_b,status,requested_by) values (:A,:B,'accepted',:A);
insert into reports(reporter_id,target_type,target_id,reason) values (:A,'forum_topic','70000000-0000-4000-8000-000000000001','bad');
insert into email_subscribers(email) values ('ann@example.test');
insert into rate_limits(key) values ('maker:wizard:a0000000-0000-4000-8000-00000000000a');
savepoint s;
\echo '== keeps what was shared'
select delete_account(:A,true);
select 'users',count(*) from auth.users where id=:A union all select 'profiles',count(*) from profiles where username='ann'
union all select 'pieces kept',count(*) from custom_pieces where author_id=:F and wish is null union all select 'private',count(*) from custom_pieces where slug='priv'
union all select 'games',count(*) from published_games where author_id=:F union all select 'matches',count(*) from matches where :F in (host_id,guest_id) and :B in (host_id,guest_id)
union all select 'open match',count(*) from matches where status='open' and id='e0000000-0000-4000-8000-000000000003' union all select 'moves',count(*) from match_moves union all select 'posts',count(*) from forum_replies
union all select 'comments',count(*) from game_comments where author_id=:F union all select 'dms',count(*) from dm_messages where body='psst' union all select 'friends',count(*) from friendships
union all select 'open reports',count(*) from reports where reporter_id=:F union all select 'subs',count(*) from email_subscribers union all select 'limits',count(*) from rate_limits
union all select 'art kept',count(*) from art_uploads where owner_id=:F;
-- Nothing anywhere still carries the id, but for the address of the picture that stays.
create temp table hits(t text, n int);
do $$ declare t text; n int; begin for t in select tablename from pg_tables where schemaname='public' loop execute format('select count(*) from public.%I x where to_jsonb(x)::text like %L',t,'%a0000000-0000-4000-8000-00000000000a%') into n; if n>0 then insert into hits values(t,n); end if; end loop; end $$;
select * from hits;
\echo '== a friend request to nobody is refused'
savepoint r; \set ON_ERROR_STOP 0
insert into friendships(user_a,user_b,status,requested_by) values (:B,:F,'pending',:B);
rollback to r; 
\echo '== Ben leaves too: their games have nobody left'
select delete_account(:B,true); select count(*) as matches_left from matches;
rollback to s;
\echo '== deletes what was shared'
select delete_account(:A,false);
select (select count(*) from custom_pieces where slug in ('pub','priv')) pieces, (select count(*) from published_games where slug='g1') games, (select count(*) from art_uploads where owner_id=:F) art_still_used_by_ben;
rollback to s;
\echo '== staff and NPCs stay'
insert into user_roles(user_id,role) values (:A,'admin'); select delete_account(:A,true);
rollback to s; select delete_account(id,true) from npcs limit 1;
rollback;

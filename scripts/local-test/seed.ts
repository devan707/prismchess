import { BUILTIN_GAMES } from "../../src/game/library";
const d:any = BUILTIN_GAMES.find(g=>g.id==="mini-6")!.build(); d.placements = d.placements.slice(); d.name="x";
// One pawn less makes it a game of its own.
const i=d.placements.findIndex((p:any)=>/P/.test(JSON.stringify(p))); d.placements.splice(i,1);
const q=(s:string)=>"'"+s.replace(/'/g,"''")+"'";
const U=[["a","ann"],["b","bob"],["c","carl"]];
for(const [k,n] of U){const id=`a0000000-0000-4000-8000-00000000000${k}`;
 console.log(`insert into auth.users(id,email) values ('${id}','${n}@example.com') on conflict do nothing; insert into public.profiles(id,username,display_name) values ('${id}','${n}','${n[0].toUpperCase()+n.slice(1)}') on conflict (id) do update set username=excluded.username, display_name=excluded.display_name; update public.profiles set onboarded=true, age_confirmed=true, tos_accepted_at=now(), tos_version='2026-12-28', privacy_version='x', email_choice_at=now() where id='${id}';`);}
console.log(`delete from public.matches; delete from public.notifications; delete from public.weekly_games; delete from public.published_games where slug in ('bee-war','old-war');`);
console.log(`insert into public.published_games(id,author_id,slug,name,description,design,play_count) values ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000b','bee-war','Bee War','Small board, big bees. Take the hive.',${q(JSON.stringify(d))}::jsonb,40);`);
console.log(`update public.profiles set turn_email_opt_in=true where id='a0000000-0000-4000-8000-00000000000b'; update public.profiles set turn_email_opt_in=false where id<>'a0000000-0000-4000-8000-00000000000b'; delete from public.rate_limits where true;`);

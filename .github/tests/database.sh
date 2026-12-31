#!/bin/bash
# An empty test database on this computer, like the live one but with nothing in it: runs every database file, signs in one made-up player.
set -euo pipefail
K=$(cd "$(dirname "$0")" && pwd); mkdir -p out /tmp/p; export PGPASSWORD=postgres
JWT=$(sed -n 's/^TEST_JWT_SECRET=//p' .env); D="docker run -d --network host"
q() { psql -h 127.0.0.1 -p 54322 -v ON_ERROR_STOP=1 -q "$@"; }
H=public.ecr.aws; for i in $H/supabase/postgres:15.8.1.060 $H/supabase/gotrue:v2.170.0 $H/supabase/postgrest:v12.2.3; do { docker pull -q $i || { docker pull -q docker.io/${i#$H/} && docker tag docker.io/${i#$H/} $i; } || { sleep 15; docker pull -q $i; }; } & done; wait  # Amazon's copy has a limit; Supabase puts the same ones on Docker Hub
$D --name db -e POSTGRES_PASSWORD=postgres -e JWT_SECRET="$JWT" -e POSTGRES_PORT=54322 -e PGPORT=54322 $H/supabase/postgres:15.8.1.060 postgres -c config_file=/etc/postgresql/postgresql.conf -p 54322
for _ in $(seq 60); do [[ $(docker logs db 2>&1) == *"pg_cron scheduler started"* ]] && q -U postgres -tc "select 1" >/dev/null 2>&1 && break; sleep 1; done; sleep 1
q -U supabase_admin -d postgres -c "alter role supabase_auth_admin password 'postgres'; alter role authenticator password 'postgres'"
$D --name auth -e GOTRUE_API_HOST=127.0.0.1 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:54321 -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:postgres@127.0.0.1:54322/postgres -e GOTRUE_SITE_URL=http://127.0.0.1:8191 -e GOTRUE_JWT_SECRET="$JWT" -e GOTRUE_JWT_EXP=36000 -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true $H/supabase/gotrue:v2.170.0
for _ in $(seq 30); do [[ $(docker logs auth 2>&1) == *"API started"* ]] && break; sleep 1; done
# A few files expect the live message table and Devan's admin account to be there: stand-ins for both.
q -U supabase_admin -d postgres <<'S'
create table if not exists realtime.messages(topic text, extension text, payload jsonb, event text, private boolean, updated_at timestamp default now(), inserted_at timestamp default now(), id uuid default gen_random_uuid() primary key);
alter table realtime.messages owner to postgres;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
values('035eb47e-13fd-4abd-8658-9ad7709cd3c6','00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin@test.local',extensions.crypt('testpass1',extensions.gen_salt('bf')),now(),'{"provider":"email"}','{}',now(),now(),'','','','');
S

# The live database also has rules against spam and slurs that are kept out of this public code. Stand-ins that let everything through:
private() { q -U postgres <<'S'
create table if not exists public.use_limits(what text, seconds integer, most integer, primary key (what, seconds));
alter table public.forum_topics add column if not exists is_hidden boolean not null default false;
alter table public.forum_replies add column if not exists is_hidden boolean not null default false;
alter table public.game_comments add column if not exists is_hidden boolean not null default false;
create or replace function public.keep_to_limits() returns trigger language plpgsql as 'begin return new; end';
create or replace function public.no_slurs() returns trigger language plpgsql as 'begin return new; end';
create or replace function public.has_slur(_text text) returns boolean language sql immutable as 'select false';
S
}
for f in supabase/migrations/*.sql; do
  [[ $f != */20261226010000* ]] || private
  q -U postgres -1 -f "$f" > /tmp/p/m.log 2>&1 || { echo "FAILED $f: $(grep ERROR /tmp/p/m.log | head -2)"; }
  [[ $f == */20260617160444* ]] && q -U postgres -c "insert into profiles(id,username) values('035eb47e-13fd-4abd-8658-9ad7709cd3c6','boss') on conflict do nothing" || true
done 2>&1 | tee out/database.log
echo "database files: $(ls supabase/migrations/*.sql | wc -l), failed: $(grep -c ^FAILED out/database.log || true)" | tee -a out/database.log
$D --name rest -e PGRST_DB_URI=postgres://authenticator:postgres@127.0.0.1:54322/postgres -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$JWT" -e PGRST_SERVER_PORT=3001 $H/supabase/postgrest:v12.2.3
nohup node "$K/gateway.mjs" > /tmp/p/gateway.log 2>&1 &
sleep 4; node --env-file=.env "$K/player.mjs" | tee -a out/database.log
! grep -q ^FAILED out/database.log # a file that fails makes the run red

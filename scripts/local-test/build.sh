HERE=$(cd "$(dirname "$0")" && pwd)
P="psql -h /tmp -p 5499 -U postgres"; $P -qc "drop database if exists prism" ; $P -qc "create database prism"; $P -d prism -q -f $HERE/boot.sql >/dev/null 2>&1
$P -d prism -qc "create table realtime.messages (id bigint, topic text, extension text); create function realtime.topic() returns text language sql as 'select null::text'"
cd $HERE/../../supabase/migrations
grep -ohE "'[0-9a-f-]{36}'" 20260617162451*.sql | sort -u | while read u; do $P -d prism -qc "insert into auth.users(id,email) values ($u, 'staff@example.test') on conflict do nothing"; done
left=$(ls *.sql); $P -d prism -qc "select 1" >/dev/null
for pass in 1 2 3 4 5; do next=""; for f in $left; do
 [ $f = 20261226010000_games_and_pieces_as_posts.sql ] && $P -d prism -qc "alter table public.game_comments add column if not exists is_hidden boolean not null default false"
 sed -E 's/^ *CREATE EXTENSION[^;]*;//I' $f > /tmp/m.sql; if o=$($P -d prism -q -1 -v ON_ERROR_STOP=1 -f /tmp/m.sql 2>&1 >/dev/null | grep -m1 ERROR); then next="$next $f"; echo "$pass $f ${o:0:200}" >> /tmp/err.$pass; fi; done
 [ $pass = 1 ] && $P -d prism -q -f $HERE/live_fns.sql 2>&1 | head -5; [ $pass = 1 ] && $P -d prism -q -f $HERE/live_cols.sql 2>/dev/null
 echo "pass $pass left: $(echo $next | wc -w)"; [ "$next" = "$left" ] && break; left="$next"; done; echo "$left"; cat /tmp/err.$pass

$P -d prism -q -f $HERE/live_fns.sql; $P -d prism -q -f $HERE/live_cols.sql 2>&1 | grep -i error; $P -d prism -q -f $HERE/live_trg.sql 2>&1 | grep ERROR | head
$P -d prism -Atc "select count(*) from pg_tables where schemaname='public'"
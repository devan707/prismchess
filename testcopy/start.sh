#!/bin/bash
# Test copy only: starts a fresh throwaway database with made-up players, then the game.
set -e
cd "$(dirname "$0")"
# A fixed secret keeps people signed in when it restarts.
export TESTCOPY_SECRET=${TESTCOPY_SECRET:-$(head -c 32 /dev/urandom | base64 | tr -d '\n=+/')}
B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=/tmp/pgdata; rm -rf $D; mkdir -p $D; chown postgres $D
as() { if [ "$(id -u)" = 0 ]; then su postgres -c "$1"; else bash -c "$1"; fi; }
as "$B/initdb -D $D -A trust -U postgres" >/dev/null
as "$B/pg_ctl -D $D -w -l /tmp/pg.log -o '-p 5432 -k /tmp -c listen_addresses=127.0.0.1 -c shared_buffers=24MB -c max_connections=20 -c fsync=off -c synchronous_commit=off -c jit=off' start" >/dev/null
P="psql -h /tmp -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "create database game"
$P -d game -f stubs.sql >/dev/null
for f in ../supabase/migrations/*.sql; do
  case "$f" in *20261226010000*) $P -d game -f rules.sql >/dev/null;; esac
  $P -d game -f "$f" >/dev/null 2>/tmp/m.err || { cat /tmp/m.err; exit 1; }; done
( echo "set session_replication_role = replica;"; cat seed.sql ) | $P -d game >/dev/null
$P -d game -f live.sql
$P -d game -v xmas="$(cat xmas.json)" -f social.sql >/dev/null
$P -d game -v finished="$(cat finished.json)" -f feed.sql >/dev/null
$P -d game -f levels.sql >/dev/null
$P -d game -f captures.sql >/dev/null
$P -d game -f latest.sql >/dev/null
$P -d game -f plays.sql >/dev/null
$P -d game -v moments="$(cat moments.json)" -f moments.sql >/dev/null
$P -d game -f pictures.sql >/dev/null
PGRST_DB_URI=postgres://postgres@127.0.0.1:5432/game PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$TESTCOPY_SECRET \
PGRST_DB_POOL=6 PGRST_SERVER_HOST=127.0.0.1 PGRST_SERVER_PORT=3001 PGRST_LOG_LEVEL=error PGRST_DB_EXTRA_SEARCH_PATH=public,extensions \
  postgrest &
exec bun server.ts

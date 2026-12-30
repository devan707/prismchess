#!/bin/bash
# Pictures of the game's pages in a real browser: phone and computer width, light and dark.
set -euo pipefail
K=$(cd "$(dirname "$0")" && pwd); mkdir -p out /tmp/p; export K
# What to photograph: from the form, or from "[pictures home play]" in the commit message.
[ -n "$PICTURES" ] || PICTURES=$(sed -nE 's/.*\[pictures:?([^]]*)\].*/\1/p' <<< "$MESSAGE" | head -1)
[ -n "$COMPARE" ] || COMPARE=$(sed -nE 's/.*\[compare:? *([^] ]+) *\].*/\1/p' <<< "$MESSAGE" | head -1)
[ -n "${PICTURES// /}" ] || PICTURES=some
export PICTURES COMPARE
python3 -m venv /tmp/p/py && /tmp/p/py/bin/pip install -q playwright==1.55.0 pillow==11.3.0
serve() { # folder port
  (cd "$1" && exec node_modules/.bin/vite dev --host 127.0.0.1 --port "$2" --strictPort > "/tmp/p/server-$2.log" 2>&1) &
  for _ in $(seq 60); do curl -s -o /dev/null -m 20 "http://127.0.0.1:$2/" && return; sleep 1; done
  tail -30 "/tmp/p/server-$2.log"; return 1
}
serve . 8191
if [ -n "$COMPARE" ]; then
  git fetch -q --depth 1 origin -- "$COMPARE"; git worktree add -q --detach /tmp/p/old FETCH_HEAD
  cp .env /tmp/p/old/.env; cp -al node_modules /tmp/p/old/node_modules; rm -rf /tmp/p/old/node_modules/.vite*
  serve /tmp/p/old 8192
fi
ok=0; /tmp/p/py/bin/python "$K/pictures.py" 2>&1 | tee out/pictures.log || ok=1
cp /tmp/p/server-*.log out/
exit $ok

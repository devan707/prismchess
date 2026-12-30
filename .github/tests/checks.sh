#!/bin/bash
# Types and the build. Both run even when one of them fails.
mkdir -p out
node_modules/.bin/tsc --noEmit > out/types.log 2>&1 & T=$!
node_modules/.bin/vite build > out/build.log 2>&1 & B=$!
wait $T; t=$?; wait $B; b=$?
{
  [ $t = 0 ] && echo "types: pass" || { echo "types: FAIL"; grep -E "error TS" out/types.log | head -40; }
  [ $b = 0 ] && echo "build: pass" || { echo "build: FAIL"; tail -40 out/build.log; }
} | tee out/summary.txt
exit $((t || b))

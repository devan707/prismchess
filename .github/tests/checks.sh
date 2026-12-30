#!/bin/bash
# Types and the build together, then all tests. Everything runs even when one of them fails.
mkdir -p out /tmp/c; set -o pipefail
(node_modules/.bin/tsc --noEmit > out/types.log 2>&1; echo $? > /tmp/c/types) &
(node_modules/.bin/vite build > out/build.log 2>&1; echo $? > /tmp/c/build) &
wait
# In four parts, so all four processors work.
F=($(ls tests/*.test.ts* | sort)); n=${#F[@]}
for i in 0 1 2 3; do (bun test --timeout 60000 "${F[@]:$((i*n/4)):$(((i+1)*n/4-i*n/4))}" > /tmp/c/tests$i.log 2>&1; echo $? > /tmp/c/part$i) & done; wait
cat /tmp/c/tests?.log > out/tests.log
sum() { grep -hE "^ *[0-9]+ $1$" /tmp/c/tests?.log | awk '{s+=$1} END {print s+0}'; }
bad=0; for f in types build part0 part1 part2 part3; do [ "$(cat /tmp/c/$f)" = 0 ] || bad=1; done
{
  echo "types: $([ "$(cat /tmp/c/types)" = 0 ] && echo pass || echo FAIL)"
  echo "build: $([ "$(cat /tmp/c/build)" = 0 ] && echo pass || echo FAIL)"
  echo "tests: $(sum pass) pass, $(sum fail) fail, $n files"
  grep -hE "^\(fail\)" out/tests.log | sort -u
  grep -E "error TS" out/types.log | head -40
  [ "$(cat /tmp/c/build)" = 0 ] || tail -40 out/build.log
  for i in 0 1 2 3; do [ "$(cat /tmp/c/part$i)" = 0 ] || grep -hE -B2 -A12 "^error" /tmp/c/tests$i.log | head -80; done
} | tee out/summary.txt
exit $bad

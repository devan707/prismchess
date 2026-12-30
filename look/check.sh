#!/bin/bash
# Test only, never merge. In a Lovable draft's project folder: types, build and tests of the newest light-name.
P=$PWD; OUT=$P/look-test; mkdir -p $OUT; exec > $OUT/check.log 2>&1
W=/tmp/u/last; rm -rf $W /tmp/u/dl2; mkdir -p $W/node_modules /tmp/u/dl2; curl -sL https://github.com/devan707/prismchess/archive/refs/heads/light-name.tar.gz | tar xz -C /tmp/u/dl2; mv /tmp/u/dl2/*/* $W/; cp $P/.env* $W/ 2>/dev/null
(cd $P/node_modules && ls -A | grep -v '^\.vite' | while read d; do cp -al "$d" $W/node_modules/ 2>/dev/null || cp -r "$d" $W/node_modules/; done)
cd $W; ls src/lib/message-links.ts; node_modules/.bin/tsc --noEmit | tail -20; echo "tsc exit ${PIPESTATUS[0]}"
F=($(ls tests/*.test.ts* | sort)); n=${#F[@]}
for i in 0 1 2; do timeout 600 bun test --timeout 60000 ${F[@]:$((i*n/3)):$(((i+1)*n/3-i*n/3))} > /tmp/u/last$i.log 2>&1 & w[$i]=$!; done; wait ${w[@]}
for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/u/last$i.log; done
timeout 600 node_modules/.bin/vite build > /tmp/u/build.log 2>&1; echo "build exit $?"; tail -5 /tmp/u/build.log | cut -c1-200
echo FINISHED

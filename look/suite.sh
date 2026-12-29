#!/bin/bash
# The whole suite, the types and the build of one branch.
P=$PWD; export OUT=$P/drawing-test; mkdir -p $OUT; rm -rf /tmp/cs; mkdir -p /tmp/cs; B=free-redraw
curl -sL https://github.com/devan707/prismchess/archive/refs/heads/$B.tar.gz | tar xz -C /tmp/cs
G=/tmp/cs/prismchess-$B; ln -sfn $P/node_modules $G/node_modules; cd $G
(node_modules/.bin/tsc --noEmit > /tmp/cs/tsc.log 2>&1; echo "tsc exit $?" >> /tmp/cs/tsc.log) & A=$!
F=($(ls tests/*.test.ts* | sort)); N=${#F[@]}; T=($A)
for i in 0 1 2; do timeout 500 bun test --timeout 30000 ${F[@]:$((i*N/3)):$((N/3+1))} > /tmp/cs/test$i.log 2>&1 & T+=($!); done; wait ${T[@]}
(timeout 400 node_modules/.bin/vite build > /tmp/cs/build.log 2>&1; echo "build exit $?" >> /tmp/cs/build.log)
{ tail -8 /tmp/cs/tsc.log; for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/cs/test$i.log; done; tail -3 /tmp/cs/build.log; } | tee $OUT/suite.log

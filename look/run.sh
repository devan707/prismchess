#!/bin/bash
# Run from the project folder of this draft. BRANCH says which one.
P=$PWD; export OUT=$P/drawing-test; mkdir -p $OUT /tmp/cs; B=free-redraw-look
curl -sL https://github.com/devan707/prismchess/archive/refs/heads/$B.tar.gz | tar xz -C /tmp/cs
G=/tmp/cs/prismchess-$B; mkdir -p $G/look/public; ln -sfn $P/node_modules $G/node_modules; cd $G
if [ -s $OUT/made.txt ]; then cp $OUT/made.txt look/public/made.json; else timeout 300 node look/draw.mjs > $OUT/draw.log 2>&1; fi
(cd look && exec ../node_modules/.bin/vite --config vite.config.mjs > $OUT/vite.log 2>&1) & V=$!
sleep 8; timeout 280 python3 look/shoot.py > $OUT/shoot.log 2>&1; kill $V
node_modules/.bin/tsc --noEmit > $OUT/tsc.log 2>&1; echo "tsc exit $?" >> $OUT/tsc.log
F=($(ls tests/*.test.ts* | sort)); N=${#F[@]}; T=()
for i in 0 1 2; do timeout 400 bun test --timeout 30000 ${F[@]:$((i*N/3)):$((N/3+1))} > /tmp/cs/test$i.log 2>&1 & T+=($!); done; wait ${T[@]}
for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/cs/test$i.log; done > $OUT/tests.log
for f in $OUT/*.jpg; do base64 -w0 $f > ${f%.jpg}.txt; rm $f; done
cp look/public/made.json $OUT/made.txt
tail -c 1500 $OUT/draw.log; tail -5 $OUT/tsc.log; cat $OUT/shoot.log $OUT/tests.log; tail -5 $OUT/vite.log

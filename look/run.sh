#!/bin/bash
# Run from the project folder of the draft: bash <(curl -sL .../look/run.sh)
P=$PWD; OUT=$P/look-test; mkdir -p $OUT /tmp/t; export OUT
for b in look-kit; do curl -sL https://github.com/devan707/prismchess/archive/refs/heads/$b.tar.gz | tar xz -C /tmp/t; ln -sfn $P/node_modules /tmp/t/prismchess-$b/node_modules; done
N=/tmp/t/prismchess-look-kit; cd $N
timeout 300 node look/draw.mjs > $OUT/draw.log 2>&1
(node_modules/.bin/tsc --noEmit > $OUT/tsc.log 2>&1; echo "tsc exit $?" >> $OUT/tsc.log) & T=$!
A=
(cd $N/look && PORT=5202 ../node_modules/.bin/vite --config vite.config.mjs > $OUT/vite-new.log 2>&1) & B=$!
sleep 10; timeout 420 python3 look/shoot.py > $OUT/shoot.log 2>&1
kill $A $B
F=($(ls tests/*.test.ts* | sort)); n=${#F[@]}
for i in 0 1 2; do timeout 400 bun test --timeout 30000 ${F[@]:$((i*n/3)):$(((i+1)*n/3-i*n/3))} > /tmp/t/test$i.log 2>&1 & W[$i]=$!; done
wait $T ${W[@]}
for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/t/test$i.log; done > $OUT/tests.log
cp look/public/made.json $OUT/made.txt
for f in $OUT/*.jpg; do base64 -w0 $f > ${f%.jpg}.txt; rm $f; done
cat $OUT/draw.log; tail -12 $OUT/tsc.log; cat $OUT/shoot.log $OUT/tests.log; tail -5 $OUT/vite-new.log; ls -la $OUT

#!/bin/bash
# In the draft's project folder. $1 = a file with lines "name address" for the pictures.
P=$PWD; OUT=$P/look-test; mkdir -p $OUT /tmp/t; export OUT
curl -sL https://github.com/devan707/prismchess/archive/refs/heads/look-kit.tar.gz | tar xz -C /tmp/t
curl -sL https://github.com/devan707/prismchess/archive/210da80d.tar.gz | tar xz -C /tmp/t
N=/tmp/t/prismchess-look-kit; O=$(ls -d /tmp/t/prismchess-210da80d*); mkdir -p $N/look/public/api/public/piece-img/00000000-0000-0000-0000-000000000000
while read -r n u; do [ -n "$u" ] && curl -sL "$u" -o $N/look/public/api/public/piece-img/00000000-0000-0000-0000-000000000000/$n.png; done < "${1:-/dev/null}"
ls -la $N/look/public/api/public/piece-img/00000000-0000-0000-0000-000000000000 > $OUT/pics.log
rm -rf $O/look; cp -r $N/look $O/look; for d in $N $O; do ln -sfn $P/node_modules $d/node_modules; done
cd $N; [ -z "$2" ] && (node_modules/.bin/tsc --noEmit > $OUT/tsc.log 2>&1; echo "tsc exit $?" >> $OUT/tsc.log) & T=$!
(cd $O/look && PORT=5211 exec ../node_modules/.bin/vite --config vite.config.mjs > $OUT/vite-old.log 2>&1) & A=$!
(cd $N/look && PORT=5212 exec ../node_modules/.bin/vite --config vite.config.mjs > $OUT/vite-new.log 2>&1) & B=$!
sleep 10; timeout 420 python3 look/shoot.py > $OUT/shoot.log 2>&1
kill $A $B
F=($(ls tests/*.test.ts* | sort)); n=${#F[@]}
[ -z "$2" ] && for i in 0 1 2; do timeout 400 bun test --timeout 30000 ${F[@]:$((i*n/3)):$(((i+1)*n/3-i*n/3))} > /tmp/t/test$i.log 2>&1 & W[$i]=$!; done
[ -z "$2" ] && wait $T ${W[@]}
[ -z "$2" ] && for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/t/test$i.log; done > $OUT/tests.log
for f in $OUT/*.jpg; do base64 -w0 $f > ${f%.jpg}.txt; rm $f; done
tail -12 $OUT/tsc.log; cat $OUT/shoot.log $OUT/tests.log; ls -la $OUT

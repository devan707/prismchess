#!/bin/bash
# Test only, never merge. In a Lovable draft's project folder: takes pictures of the app from main and from light-calm, each in a copy of its own under /tmp, and runs the checks. Changes nothing in the project but the folder look-test.
P=$PWD; OUT=$P/look-test; K=$(cd $(dirname $0) && pwd); rm -rf $OUT /tmp/u; mkdir -p $OUT /tmp/u; export OUT
exec > >(tee $OUT/run.log) 2>&1
for v in main light-calm; do
  mkdir -p /tmp/u/$v /tmp/u/dl; curl -sL https://github.com/devan707/prismchess/archive/refs/heads/$v.tar.gz | tar xz -C /tmp/u/dl; mv /tmp/u/dl/*/* /tmp/u/$v/
  cp $P/.env* /tmp/u/$v/ 2>/dev/null; cp $K/christmas.jpg /tmp/u/$v/public/look-christmas.jpg
  mkdir /tmp/u/$v/node_modules; (cd $P/node_modules && ls -A | grep -v '^\.vite' | while read d; do cp -al "$d" /tmp/u/$v/node_modules/ 2>/dev/null || cp -r "$d" /tmp/u/$v/node_modules/; done)
done
python3 $K/seed.py
for v in main light-calm; do python3 $K/fake.py /tmp/u/$v; done
go() { # name folder port
  cd /tmp/u/$2; export VITE_SUPABASE_URL=$SUPABASE_URL; setsid node_modules/.bin/vite dev --port $3 --strictPort --host 127.0.0.1 > /tmp/u/$1.server.log 2>&1 & S=$!
  for i in $(seq 60); do curl -s -o /dev/null -m 20 http://127.0.0.1:$3/ && break; sleep 2; done
  timeout ${4} python3 $K/shoot.py $1 $3; tail -3 /tmp/u/$1.server.log | cut -c1-300; kill -- -$S 2>/dev/null; cd $P; sleep 2
}
go before main 8191 400; go after light-calm 8192 400
python3 $K/sheets.py
cd /tmp/u/light-calm; for f in $(cd /tmp/u/real && find . -type f); do cp /tmp/u/real/$f $f; done; node_modules/.bin/tsc --noEmit > $OUT/tsc.log 2>&1; echo "tsc exit $?" | tee -a $OUT/tsc.log
timeout 600 node_modules/.bin/vite build > $OUT/build.log 2>&1; echo "build exit $?"; tail -c 1500 $OUT/build.log > $OUT/b && mv $OUT/b $OUT/build.log
F=($(ls tests/*.test.ts* | sort)); n=${#F[@]}
for i in 0 1 2; do timeout 600 bun test --timeout 60000 ${F[@]:$((i*n/3)):$(((i+1)*n/3-i*n/3))} > /tmp/u/test$i.log 2>&1 & W[$i]=$!; done; wait ${W[@]}
for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/u/test$i.log; done | tee $OUT/tests.log
ls -la $OUT; echo FINISHED

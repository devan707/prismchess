#!/bin/bash
# Test only, never merge. In a Lovable draft's project folder: takes pictures of the app before and after branch light-mode, and runs the checks.
P=$PWD; OUT=$P/look-test; K=$(cd $(dirname $0) && pwd); mkdir -p $OUT /tmp/t; export OUT
PORT=${PORT:-8080}; curl -s -o /dev/null -w "dev server %{http_code}\n" http://localhost:$PORT/ > $OUT/run.log
python3 -c "import playwright, PIL; print('tools ok')" >> $OUT/run.log 2>&1
timeout 400 python3 $K/shoot.py before $PORT >> $OUT/run.log 2>&1
curl -sL https://github.com/devan707/prismchess/archive/refs/heads/light-mode.tar.gz | tar xz -C /tmp/t
N=/tmp/t/prismchess-light-mode; cp -r $N/src/. $P/src/; sleep 12
timeout 900 python3 $K/shoot.py after $PORT >> $OUT/run.log 2>&1
python3 $K/sheets.py >> $OUT/run.log 2>&1
node_modules/.bin/tsc --noEmit > $OUT/tsc.log 2>&1; echo "tsc exit $?" >> $OUT/tsc.log
F=($(ls tests/*.test.ts* | sort)); n=${#F[@]}
for i in 0 1 2; do timeout 500 bun test --timeout 60000 ${F[@]:$((i*n/3)):$(((i+1)*n/3-i*n/3))} > /tmp/t/test$i.log 2>&1 & W[$i]=$!; done; wait ${W[@]}
for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/t/test$i.log; done > $OUT/tests.log
git checkout -q -- src 2>/dev/null; git clean -fdq src 2>/dev/null
tail -5 $OUT/tsc.log; cat $OUT/run.log $OUT/tests.log; ls -la $OUT

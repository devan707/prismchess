#!/bin/bash
# Run from the project folder of this draft. The browser look, the types, the whole suite and the build, side by side.
P=$PWD; export OUT=$P/drawing-test; mkdir -p $OUT; rm -rf /tmp/cs; mkdir -p /tmp/cs; B=game-looks-look
curl -sL https://github.com/devan707/prismchess/archive/refs/heads/$B.tar.gz | tar xz -C /tmp/cs
G=/tmp/cs/prismchess-$B; mkdir -p $G/look/public; ln -sfn $P/node_modules $G/node_modules; cd $G
if [ -s look/public/made.json ]; then true; elif [ -s $OUT/made.txt ]; then cp $OUT/made.txt look/public/made.json; else timeout 200 node look/draw.mjs > $OUT/draw.log 2>&1; fi
if [ "$1" != "look" ]; then (node_modules/.bin/tsc --noEmit > /tmp/cs/tsc.log 2>&1; echo "tsc exit $?" >> /tmp/cs/tsc.log) & A=$!; fi
(cd look && exec ../node_modules/.bin/vite --config vite.config.mjs > $OUT/vite.log 2>&1) & V=$!
sleep 5; (curl -s localhost:5199/ >/dev/null; curl -s localhost:5199/main.tsx > /dev/null); sleep 6; timeout 240 python3 look/shoot.py > $OUT/shoot.log 2>&1; kill $V
if [ "$1" != "look" ]; then
F=($(ls tests/*.test.ts* | sort)); N=${#F[@]}; T=($A)
for i in 0 1 2; do timeout 400 bun test --timeout 30000 ${F[@]:$((i*N/3)):$((N/3+1))} > /tmp/cs/test$i.log 2>&1 & T+=($!); done; wait ${T[@]}
fi
if [ "$1" != "x" ]; then [ "$1" = "look" ] && { timeout 300 node_modules/.bin/tsc --noEmit; echo "tsc exit $?"; }; timeout 400 node_modules/.bin/vite build > /tmp/cs/build.log 2>&1; echo "build exit $?"; tail -4 /tmp/cs/build.log; fi
for f in $OUT/*.jpg; do base64 -w0 $f > ${f%.jpg}.txt; rm $f; done
tail -8 /tmp/cs/tsc.log 2>/dev/null; cat $OUT/shoot.log; [ "$1" = "look" ] || for i in 0 1 2; do grep -E "^\(fail\)|^ *[0-9]+ (pass|fail)|^error" /tmp/cs/test$i.log; done; tail -5 $OUT/vite.log

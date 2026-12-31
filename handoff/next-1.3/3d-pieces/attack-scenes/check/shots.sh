#!/bin/bash
# shots.sh W H COLS OUT shot... : draws several moments of the 3D board. PAGE: another copy of the page
cd /root/w/sim; P=${PAGE:-/home/user/page}; cp $P/{motion,shatter,crystal,attack}.js .; [ -f $P/mate.js ] && cp $P/mate.js $P/moments.js .; timeout 58 node b3.mjs "$@" 2>&1 | grep -v "^$" | tail -8

#!/bin/bash
cd /root/w/sim; rm -rf /root/w/tall /root/w/wide
for p in 0 1 2 3; do node film.mjs /root/w/tall 1080 1920 tall 30 $p/4 & done; wait
for p in 0 1 2 3; do node film.mjs /root/w/wide 1920 1080 wide 30 $p/4 & done; wait; echo finished

#!/bin/bash
# fx.sh grid outdir size name1 name2 ... ('-' skips)
cd /home/user/pc; g=$1;o=$2;s=$3;shift 3;b=tmp/$(basename $g .webp)_; rm -f $b*; python3 split.py $g $b; i=0
for n in "$@"; do [ "$n" = - ] || python3 keep.py $b$i.png $o/$n.png $s; i=$((i+1)); done

#!/bin/bash
# run.sh out pct spp [VAR=..]
o=$1;p=$2;n=$3;shift 3; env "$@" python3 scene.py $o $p $n 2>&1 | grep -E "Error|error|rendered|line" 

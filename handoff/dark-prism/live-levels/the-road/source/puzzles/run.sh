# run.sh "A 9,10" "B 11" ... : side by side, stops as soon as all are done
rm -f o-*; i=0; for a in "$@"; do i=$((i+1)); timeout 52 node solve.mjs $a > o-$i 2>&1 & done; wait; cat o-* | cut -c1-900

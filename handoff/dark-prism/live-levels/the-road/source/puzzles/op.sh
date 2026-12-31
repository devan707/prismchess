# op.sh MAP FUEL CAP : an opening with the arrow (any), without any fire, and by hand only (no arrow)
A='{"start":900,"every":900,"cap":0,"arrow":2,"dark":1}';B='{"start":900,"every":900,"cap":0,"dark":1}'
HU=$A BARE=1 timeout 50 node solve.mjs $1 $2 $3 t > op-$1-any 2>&1 &
HU=$A BARE=1 NOF=1 timeout 50 node solve.mjs $1 $2 $3 t > op-$1-none 2>&1 &
HU=$B timeout 50 node solve.mjs $1 $2 $3 t > op-$1-hand 2>&1 & wait
for k in any none hand; do echo "$1 $k: $(cut -c1-330 op-$1-$k)"; done

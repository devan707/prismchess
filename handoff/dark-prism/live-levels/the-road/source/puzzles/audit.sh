# audit.sh MAP FUEL CAP : every way, no fire, no hound fought, never apart
export HU=${HU:-'{"start":900,"every":900,"cap":0,"far":99,"sight":1}'}
(timeout 55 node solve.mjs $1 $2 $3 t > c1 2>&1 & NOF=1 timeout 55 node solve.mjs $1 $2 $3 > c2 2>&1 & NOK=1 timeout 55 node solve.mjs $1 $2 $3 > c3 2>&1 & TOG=${4:-2} timeout 55 node solve.mjs $1 $2 $3 > c4 2>&1 & wait)
for i in 1 2 3 4; do echo "$(echo 'all nofire nofight together'|cut -d' ' -f$i): $(cut -c1-500 c$i)"; done

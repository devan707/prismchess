# f.sh MAP FUEL CAP "turns" "bridge sets" : is there a win when the shot at the grass is on that turn and exactly these bridges burn (0 none)
m=$1;f=$2;c=$3;T=$4;K=$5; for t in $T; do for k in $K; do echo "$m $t $k"; done; done | xargs -P 4 -L1 sh -c 'b=$2; [ $b = 0 ] && b=; BURN=$b MUST=$b FT=$1 timeout 45 node solve.mjs $0 '$f' '$c' > tog/y-$0-$1-$2 2>&1'
for k in $K; do for t in $T; do echo "$m f$f [$k] shot $t: $(cut -c1-130 tog/y-$m-$t-$k)"; done; done

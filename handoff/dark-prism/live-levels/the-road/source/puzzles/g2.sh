# g.sh FUEL CAP "turns" MAP... : wins by shot turn, with the way there (small letter: the bridge the torch was carried over and that burnt behind it)
f=$1;c=$2;T=$3;shift 3; for m in $*; do for t in $T; do echo "$m $t"; done; done | xargs -P 4 -L1 sh -c 'NOB=1 FT=$1 timeout 45 node solve.mjs $0 '$f' '$c' > alt/x-$0-$1 2>&1'
for m in $*; do for t in $T; do echo "$m f$f shot $t: $(cut -c1-330 alt/x-$m-$t)"; done; done

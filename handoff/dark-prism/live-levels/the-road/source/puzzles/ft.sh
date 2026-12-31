# ft.sh MAP FUEL CAP turns... : is there a win when the fire is lit on exactly that turn?
m=$1;f=$2;c=$3;shift 3; for t in "$@"; do FT=$t timeout 55 node solve.mjs $m $f $c > ft-$t 2>&1 & done; wait; for t in "$@"; do echo "lit $t: $(cut -c1-260 ft-$t)"; done

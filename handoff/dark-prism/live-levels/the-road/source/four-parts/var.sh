# lines: O json ; runs no-bridge and any
while read -r a; do for n in "" 1; do echo "$n|$a"; done; done | xargs -P 4 -d '\n' -I{} sh -c 'x=$1; n=${x%%|*}; o=${x#*|}; echo "[$n] $o => $(NOW=$n O="$o" SECS=${SECS:-24} timeout 40 node solve2.mjs ${B:-600} 4 | grep -o "[A-Zahndw]*@[0-9]*\|no win\|time.*" | head -5 | tr "\n" " ")"' _ {}

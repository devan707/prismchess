# run3.sh "maps" "fuels" games slip see tag : short dead end without burning, no growing pack
export HU='{"start":900,"every":900,"cap":0,"far":99,"sight":2,"arrow":2,"captain":1,"home":'${HOME2:-86}',"stay2":'${ST:-17}',"top":12,"ahead":1,"dark":1,"pack":{"from":99,"every":99,"max":0,"cols":[1]}}' BARE=1
for m in $1; do for f in $2; do echo "$m $f"; done; done | xargs -P 4 -L1 sh -c 'timeout 40 node newbie3.mjs $0 $1 '"$3 $4 $5"' 0 > r3-'$6'-$0-$1 2>&1'
cat r3-$6-*

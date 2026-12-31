H='[[42,1],[42,3],[42,4],[42,5],[41,0],[41,6],[35,2],[35,3],[35,4],[32,3],[32,4],[32,5]]'
for f in 10 13; do for n in "" 1; do echo "$n|{\"fuels\":[24,$f,5,4,8],\"parts\":{\"1\":{\"hounds\":$H}}}"; done; done > jobs
cat jobs | xargs -P 3 -d '\n' -I{} sh -c 'x=$1; n=${x%%|*}; o=${x#*|}; NOW=$n O="$o" SECS=280 node slip2.mjs .1 60 150 2 | grep won | sed "s/,\"parts.*}}}//"' _ {} > bg1.out 2>&1

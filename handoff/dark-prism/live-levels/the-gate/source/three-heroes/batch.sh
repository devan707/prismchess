# reads "level|rules|who|n" lines, four at a time
xargs -P4 -d'\n' -I{} bash -c 'IFS="|" read -r l r w n <<< "$1"; timeout 55 node run.mjs "$l" "$r" "$w" "$n"' _ {} 2>&1 | sort -k2,2 -k3,3 -k1,1

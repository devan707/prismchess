i=0; while read -r a; do i=$((i+1)); echo "$a"; done | xargs -P 4 -d '\n' -I{} sh -c 'set -f; timeout '${TM:-50}' node brush.mjs {} 2>&1 | cut -c1-330'

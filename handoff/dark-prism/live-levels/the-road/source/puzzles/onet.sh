while read -r a; do echo "$a"; done | xargs -P 4 -d '\n' -I{} sh -c 'timeout '${TM:-50}' node brusht.mjs {} 2>&1 | cut -c1-700'

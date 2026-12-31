xargs -P 4 -d '\n' -I{} sh -c 'x=$1; n=${x%%|*}; o=${x#*|}; NOW=$n BR=$([ -z "$n" ] && echo 10) O="$o" SECS=${T:-200} node slip2.mjs ${SL:-.1} 60 ${BM:-200} 2 2>&1 | grep "won\|no first"' _ {}

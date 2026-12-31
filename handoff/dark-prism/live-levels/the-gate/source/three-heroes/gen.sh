who=$1; n=$2; shift 2; for l in easy normal hard; do for r in "$@"; do echo "$l|$r|$who|$n"; done; done

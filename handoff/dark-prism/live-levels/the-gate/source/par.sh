#!/bin/sh
# lines "label|map|{rules}|{player}|games|max turns" on stdin, 4 at a time
tr '\n' '\0' | xargs -0 -P 4 -n 1 node "$(dirname "$0")/run.mjs"

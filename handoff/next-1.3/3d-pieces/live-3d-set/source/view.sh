F="1pnbqkr1/8/8/8/8/8/8/1PNBQKR1"
for v in "$@"; do (SETDIR=set$v xvfb-run -a -n 9$v node shot.mjs n$v.png 412 412 2>&1 | grep -v KHR; SETDIR=set$v xvfb-run -a -n 9$v node look.mjs p$v.png 480 230 "$F" 0 0.28 20 0.5 0.75 3.5 8.6 2>&1 | grep -v KHR) & done; wait
node rows.mjs cmp.png 60 660 960 260 1 $(for v in "$@"; do echo n$v.png; done); node rows.mjs cmp2.png 60 60 1200 440 .8 $(for v in "$@"; do echo p$v.png; done)

cd /home/user/pc; s=$1; shift
for t in "$@"; do (cd $s; ln -sfn ../tiles tiles; python3 ../mock.py $t ../mk_${s}_$t.png 43 bR,bN,bB,bQ,bK,bW,bN,bR bP,bA,bP,bS,bP,bP,bP,bP bD,bX,bT,bM,bL,bZ,bE,bV wJ,,..,bTR,..,wY,wH,wG wP,wP,wP,wX,wP,wM,wP,wP wV,wZ,wD,wQ,wK,wT,wL,wR) & done; wait

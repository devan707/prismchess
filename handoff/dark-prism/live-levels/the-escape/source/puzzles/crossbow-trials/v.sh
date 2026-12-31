P=/mnt/project-files/prism-chess-1.3/quests/the-escape/source/puzzles/newbie.mjs
S='{"is":"s","walk":[[4,5],[7,5]]},{"is":"s","walk":[[7,6],[4,6]]},{"is":"s","walk":[[4,1],[4,4]]}'; S4='{"is":"s","walk":[[3,3],[3,6]]}'
A='{"is":"x","walk":[[1,3],[1,6]],"look":[4],"beam":true}'
M='{"is":"x","walk":[[1,3],[1,4]],"look":[4],"beam":true},{"is":"x","walk":[[1,6],[1,5]],"look":[4],"beam":true}'
C='{"is":"x","walk":[[3,6],[8,6]],"look":[6],"beam":true}'
C2='{"is":"x","walk":[[8,3],[3,3]],"look":[2],"beam":true}'
B='{"is":"x","walk":[[10,6],[10,3]],"look":[0],"beam":true}'
case $1 in now) G="$A,$S,$S4";; two) G="$M,$S,$S4";; two3) G="$M,$S";; cross) G="$A,$C,$S";; cross2) G="$A,$C2,$S";; both) G="$A,$B,$S";; esac
for c in "" 1; do echo "$1 care=$c $(cd $(dirname $P); IDLE=1 CARE=$c node newbie.mjs normal ${N:-60} 0 "{\"guards\":[$G]}" | cut -c1-150)"; done

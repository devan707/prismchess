cd /mnt/project-files/prism-chess-1.3/quests/the-escape/source/puzzles
A='{"is":"x","walk":[[1,3],[1,6]],"look":[4],"beam":true}'; S='{"is":"s","walk":[[4,5],[7,5]]},{"is":"s","walk":[[7,6],[4,6]]},{"is":"s","walk":[[4,1],[4,4]]}'
case $1 in now) G="$A,$S,{\"is\":\"s\",\"walk\":[[3,3],[3,6]]}";; b) G="$A,{\"is\":\"x\",\"walk\":[[10,6],[10,3]],\"look\":[0],\"beam\":true},$S";; esac
echo "$1 eye=$3 care=$2 seed=$4 $(SEED=$4 IDLE=1 CARE=$2 timeout 50 node newbie.mjs normal $5 $3 "{\"guards\":[$G]}" | cut -c14-140)"

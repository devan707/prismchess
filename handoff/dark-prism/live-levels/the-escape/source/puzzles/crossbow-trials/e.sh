cd /mnt/project-files/prism-chess-1.3/quests/the-escape/source/puzzles
G='{"is":"s","walk":[[3,6],[3,3]]},{"is":"s","walk":[[7,6],[4,6]]},{"is":"s","walk":[[5,3],[5,5]]}'
case $1 in now) X='{"is":"x","walk":[[1,5]],"look":[4]}';; pace) X='{"is":"x","walk":[[1,3],[1,6]],"look":[4],"beam":true}';; esac
for c in "" 1; do echo "EASY $1 care=$c $(IDLE=1 CARE=$c node newbie.mjs easy $N 0 "{\"guards\":[$X,$G]}" | cut -c1-150)"; done

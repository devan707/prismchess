cd /mnt/project-files/prism-chess-1.3/quests/the-escape/source/puzzles
A='{"is":"x","walk":[[1,3],[1,6]],"look":[4],"beam":true}'; S='{"is":"s","walk":[[4,5],[7,5]]},{"is":"s","walk":[[7,6],[4,6]]},{"is":"s","walk":[[4,1],[4,4]]}'
echo "$1 care=$2 seed=$3 $(SEED=$3 IDLE=1 CARE=$2 node newbie.mjs normal 400 0 "{\"guards\":[$A,{\"is\":\"x\",\"walk\":$1,\"look\":[0],\"beam\":true},$S]}" | cut -c14-140)"

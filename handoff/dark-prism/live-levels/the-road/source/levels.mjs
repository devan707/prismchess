const ev=k=>t=>t%k===0?1:0;
export const map=['  D      ','~~b~~~~~~','~~b~~~~~~','~~b~~~~~~','.......#.','#..#....#','wS..#....','w#.....#.','.........','...#..#..','.#..AW..#'];
const base={map,bow:4,last:1,guards:[{walk:[[5,2],[7,2]]}],sight:2,gshield:1,daze:2,stun:2,beam:4,bigAt:[[10,3],[10,7],[8,0]],backAt:[[8,8],[8,0],[10,3]],
 gates:[[8,8],[10,3],[8,0],[10,7],[6,8],[10,0]],again:2,more:4,pack:999,
 waves:[[3,[[10,0]]],[6,[[10,3],[8,8]]],[9,[[10,7],[8,0],[6,8]]],[12,[[10,3],[10,0],[8,0],[8,8]]],[15,[[10,3],[8,0],[6,8],[10,7],[8,8],[10,0]]]]};
export const L={easy:{...base,run:4,burst:4,stay:1,total:14,after:ev(2),big:13,back:0,charge:6},
 medium:{...base,burst:2,stay:2,total:16,after:ev(2),big:12,back:0,charge:6},
 hard:{...base,burst:2,stay:2,total:24,after:t=>1,big:12,back:6,charge:10}};

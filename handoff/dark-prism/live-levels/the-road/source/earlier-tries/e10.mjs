import {base as b} from './q3.mjs';
const ev=k=>t=>t%k===0?1:0;const T=l=>l.map(l=>l.replaceAll('T',' '));
const a={...b,last:1,total:20,after:ev(2),back:8,charge:6};
const mapLow=T(['TTDTTTTTT','~~b~~~~~~','~~b~~~~~~','~~b~~~~~~','......#..','.#......#','....#....','#......#.','..#.....#','.....#.Sw','.#.AW..#w']);
const mapUp=T(['TTDTTTTTT','~~b~~~~~~','~~b~~~~~~','~~b~~~~~~','......#Sw','.#.....#w','....#....','#......#.','..#......','.....#...','.#.AW...#']);
const mapLeft=T(['TTDTTTTTT','~~b~~~~~~','~~b~~~~~~','~~b~~~~~~','.......#.','#..#....#','wS..#....','w#.....#.','.........','...#..#..','.#..AW..#']);
export const V={now:a,wake:{...a,wake:[[5,6],[7,6]]},low:{...a,map:mapLow,guards:[{walk:[[8,7],[8,4]]}]},up:{...a,map:mapUp,guards:[{walk:[[5,6],[5,3]]}]},upwake:{...a,map:mapUp,guards:[{walk:[[5,6],[5,3]]}],wake:[[4,5],[6,8]]},left:{...a,map:mapLeft,guards:[{walk:[[6,2],[6,3]]}]}};
const n={n:2,shield2:1,fallCost:1000,width:8},c={shield2:1,eye:.97};
export const P={'careful early':[{...c,shield1:1},300],'careful late':[{...c,late:1},300],'plans early':[{...n,shield1:1},40],'plans late':[{...n,late:1},40],'plans falls fast':[{...n,late:1,fallCost:-500},40]};

import {board,many,thinker,sitter} from './torch.mjs';
const [,,what,map='easy',N='50']=process.argv;const S={
 brave:[{brave:3,every:2,grow:8,endless:1},{brave:4,every:2,grow:8,endless:1},{brave:4,every:2,grow:5,endless:1},{brave:5,every:2,grow:5,endless:1}],
 burn:[{burn:8,fires:[84,55,41],every:3},{burn:12,fires:[84,55,41],every:3},{burn:8,fires:[84,55,41],every:2,endless:1}],
 bow:[{bow:'three',bolt:9,bowFirst:1,aims:1,every:3},{bow:'three',bolt:9,bowFirst:1,aims:1,every:2,brave:4,endless:1}]}[what];
for(const o of S){const B=board(map,o);console.log(JSON.stringify(o));console.log(' newbie ',many(B,{shield:1},+N));console.log(' sitterW',many(B,{play:sitter,sit:1},20));console.log(' think2 ',many(B,{shield:1,play:thinker,n:2,width:6},14))}

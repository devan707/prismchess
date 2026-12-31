import {board,many,newbie,thinker,sitter,game,rng,start} from './torch.mjs';
const [,,map='easy',N='60',js='{}']=process.argv;const B=board(map,JSON.parse(js));
const t=Date.now();console.log('newbie ',many(B,{shield:1},+N));console.log('sitterW',many(B,{play:sitter,sit:1},Math.min(30,+N),1,90));console.log('sitterA',many(B,{play:sitter,sit:2},Math.min(30,+N),1,90));console.log(Date.now()-t);
console.log('think2 ',many(B,{shield:1,play:thinker,n:2,width:6},Math.min(20,+N/2|0)));console.log(Date.now()-t);

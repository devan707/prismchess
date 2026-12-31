import {board,many,thinker,sitter} from './torch.mjs';
const [,,map,js,N='80',T='12']=process.argv;const o=JSON.parse(js),B=board(map,o);let h=map+' '+js+'\n';
h+=' newbie '+many(B,{shield:1,probe:1},+N)+'\n';h+=' sitterW'+many(B,{play:sitter,sit:1},16)+'\n';if(+T)h+=' think2 '+many(B,{shield:1,play:thinker,n:2,width:5},+T,1,70);console.log(h);

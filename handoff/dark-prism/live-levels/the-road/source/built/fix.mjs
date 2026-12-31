import {game,rng,D} from './bots.mjs';import fs from 'fs';import {DUNGEONS} from '/home/claude/prismchess/src/quests/frame/dungeons.js';
const Q=DUNGEONS.find(q=>q.id==='the-road'),out={};
for(const l of ['easy','normal','hard'])for(let s=1;s<60&&!out[l];s++){const q=D.drawn(Q,l),L=[];const r=game(q,{shield1:1,shield2:1,log:2,pair:2,n:l==='hard'?2:1,fallCost:l==='hard'?300:0,width:8},rng(s),70,(g,m)=>{L.push(m);});
 if(r.over>0){const all=[];for(const m of L){all.push(m);}const g=D.start(Q,l),list=[];for(const m of L){list.push(m);D.play(g,m);if(!D.over(g)){const e=D.moves(g)[0];list.push(e);D.play(g,e)}}console.log(l,s,list.length,D.check(Q,list,l));out[l]=list}}
fs.writeFileSync('/home/claude/prismchess/tests/fixtures/won-roads.json',JSON.stringify(out));

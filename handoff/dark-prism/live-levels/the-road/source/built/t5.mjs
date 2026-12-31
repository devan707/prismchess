import {many,D} from './bots.mjs';import {DUNGEONS} from '/home/claude/prismchess/src/quests/frame/dungeons.js';
const Q=DUNGEONS.find(q=>q.id==='the-road');const [,,l,how,N]=process.argv,B={shield2:1},P={n:2,pair:2,fallCost:300};
const O={shield:{...B,shield1:1,nolog:1},gate:{...B,late:1,log:2},gateW:{...B,late:1,log:1},both:{...B,shield1:1,log:2},none:{...B,late:1,nolog:1},idle:{...B,idle:1},caught:{...B,idle:1,n:2,pair:2},look1:{...B,shield1:1,log:2,n:1,eye:.85},look1s:{...B,shield1:1,nolog:1,n:1}};
const s0=D.start;const q=D.drawn(Q,l);console.log(l,how.padEnd(7),many(q,{...O[how.replace(/^P/,'')],...(how[0]==='P'?P:{})},+N,+(process.env.S??1)));

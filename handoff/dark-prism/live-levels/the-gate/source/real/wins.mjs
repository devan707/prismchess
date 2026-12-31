// Won games for the tests: node wins.mjs <level> <out>
import {game,rng,careful,newcomer,D,Q} from './players.mjs';import fs from 'fs';const [,,l,out]=process.argv;let best=null;
for(let s=1;s<=(l==='hard'?400:200);s++){const r=game(l,{},rng(s));if(r.over>0&&(!best||(r.turned>best.turned)||r.turned===best.turned&&r.n<best.n))best=r}
if(!D.check(Q,best.list,l))throw Error('check');fs.writeFileSync(out,JSON.stringify(best.list));console.log(l,best.n,'turns, turned',best.turned);

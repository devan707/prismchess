// A won game on the new rules: line4 up to the skeletons, then on by itself. node gen5.mjs seed out
import {D,at,rng,R} from './base.mjs';import {part,step} from './bot.mjs';import {after} from './guard.mjs';import fs from 'fs';
const r=rng(+process.argv[2]*7+1);let g0=at(0),pre=[];for(const k of [1,2]){let e,t=0;do{e=part(k,D.clone(g0),{},r,0,1);t++}while(!e.ok&&t<5);console.log('part',k,e.ok,e.why??'',t,e.t);if(!e.ok)process.exit();g0=e.g;pre.push(...e.list)}
console.log('from',pre.length,D.part(g0),D.over(g0));const T0=Date.now();let n=0;
while(Date.now()-T0<50000){n++;const g=D.clone(g0),l=[...pre],m={};if(g.turn){const b=D.moves(g)[0];D.play(g,b);l.push(b)}let t=0;while(t++<80&&!D.over(g)&&D.part(g)<6){const q=m.shot&&!D.men(g).length?after(g,{},r):step(g,m,r,0,1);D.play(g,q);l.push(q);if(D.over(g))break;const b=D.moves(g)[0];D.play(g,b);l.push(b)}if(D.over(g)||D.part(g)<6)continue;for(let i=0;i<6;i++){const e=part(4,D.clone(g),{noshield:!D.bears(g)},r,0,1);if(e.ok){l.push(...e.list);fs.writeFileSync(process.argv[3],JSON.stringify(l));console.log('won',l.length,'tries',n,'shield',D.bears(g));process.exit()}}}
console.log('no',n)

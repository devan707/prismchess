// A whole won game on any level, stage by stage, going back a stage when one won't work. LEVEL=hard node gen7.mjs seed out.json
import {D,Q,at,rng,H,sq,R} from './base.mjs';import {part,step} from './bot.mjs';import {brush} from './brush.mjs';import {after} from './guard.mjs';import fs from 'fs';
const r=rng(+process.argv[2]*7+1),T0=Date.now(),NEXT=sq(28,3),MEN=Q.hunt.parts[5].men.length,win=[0,0,0,0,0,0,0],tried=[0,0,0,0,0,0,0];
const lit=g=>H(g).every(h=>D.lit(g,h));
const S=[
 ...[1,2,3].map(n=>({go:(g,m)=>step(g,m,r,.02,1),ok:g=>D.part(g)>=n&&lit(g)&&D.hope(g,3)})),
 {go:g=>brush(g,r),ok:g=>D.torch(g,NEXT)<0&&Math.max(...H(g).map(s=>D.dist[NEXT][s]))<=3},
 {go:(g,m)=>{m.need=MEN;return step(g,m,r,.01,1)},ok:g=>D.part(g)===5&&!D.men(g).length&&D.hope(g,3)},
 {go:g=>after(g,{},r),ok:g=>D.part(g)>=6&&D.hope(g,3)},
 {go:(g,m)=>{m.noshield=!D.bears(g);return step(g,m,r,0,1)},ok:g=>D.over(g)>0}];
let line=[{g:at(0),l:[]}],fails=0;const LIM=(+process.env.SECS||50)*1000;
while(Date.now()-T0<LIM){const k=line.length-1,{g:g0,l:l0}=line[k],g=D.clone(g0),l=[...l0],m={};let t=0,ok=0;tried[k]++;while(t++<60){const q=S[k].go(g,m);D.play(g,q);l.push(q);if(D.over(g)<0)break;if(S[k].ok(g)&&D.over(g)>0){ok=1;break}const b=D.moves(g)[0];D.play(g,b);l.push(b);if(D.over(g)<0)break;if(S[k].ok(g)){ok=1;break}if(D.over(g))break}
 if(ok){win[k]++;fails=0;line.push({g,l});if(k===6){fs.writeFileSync(process.argv[3],JSON.stringify(l));console.log('WON',l.length/2|0,'turns; stages won/tried',win.map((w,i)=>w+'/'+tried[i]).join(' '));process.exit()}}
 else if(++fails>=(k===3?4:12)&&k){line.pop();fails=0}}
console.log('no; stages won/tried',win.map((w,i)=>w+'/'+tried[i]).join(' '));

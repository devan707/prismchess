import {D,Q} from './real.mjs';import fs from 'fs';
for(const i of [0,1,2,3]){const L=JSON.parse(fs.readFileSync(`won-normal-${i}.json`));const g=D.start(Q,'normal');let o=[];L.forEach((m,k)=>{if(D.kindles(g,m)&&!g.turn)o.push('light t'+(k/2+1));const n=D.torch(g,D.NEXT)>=0;D.play(g,m);if(n&&D.torch(g,D.NEXT)<0&&D.act(g)<2)o.push('torch t'+(k/2+1|0))});console.log(i,L.length/2,o.join(', '))}

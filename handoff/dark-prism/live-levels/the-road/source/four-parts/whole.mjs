import {D,at,rng} from './base.mjs';import {part} from './bot.mjs';import fs from 'fs';
const [,,seed='1',slip='0',see='1',N='1',save='']=process.argv,r=rng(+seed*91+3),T0=Date.now();process.env.SECS??='10';
for(let n=0;n<+N&&Date.now()-T0<+(process.env.L??50)*1000;n++){let g=at(0),list=[],log=[],bad=0;for(const k of [1,2,3,4]){let e,t=0;do{e=part(k,D.clone(g),{noshield:0},r,+slip,+see);t++}while(!e.ok&&t<6);if(k===3&&e.ok&&save)fs.writeFileSync(save+'.p3',JSON.stringify([...list,...e.list]));log.push(`part ${k}: ${e.ok?'won':'lost '+e.why} try ${t}, ${e.t} turns`);if(!e.ok){bad=1;break}g=e.g;list.push(...e.list)}
 console.log(log.join(' | '),'over',D.over(g),'shield',D.bears(g));if(!bad&&save){fs.writeFileSync(save,JSON.stringify(list));break}}

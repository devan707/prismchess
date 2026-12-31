// Finds a short lost game for every torch in which a hero is taken on the very turn the torch is taken, and one lost a little later. -> lost.json
import fs from 'fs';import {D,at,rng,Q} from './base.mjs';import {step} from './bot.mjs';import {brush} from './brush.mjs';
const r=rng(+process.argv[2]),W=JSON.parse(fs.readFileSync('fin8.json')),cut=[0];{const g=at(0);let p=0;W.forEach((m,i)=>{D.play(g,m);if(D.part(g)!==p){p=D.part(g);cut[p]=i+1}})}
const T0=Date.now(),got={};while(Date.now()-T0<30000&&Object.keys(got).length<9){const from=(r()*6|0),g=at(0),L=W.slice(0,cut[from]);for(const m of L)D.play(g,m);const m={};let p=D.part(g),t=0;const slip=r()*.6;
 while(t++<45){const X=D.moves(g),q=r()<slip?X[r()*X.length|0]:p===3?brush(g,r,2,6):step(g,m,r,0,.8);D.play(g,q);L.push(q);if(D.over(g))break;const b=D.moves(g)[0];D.play(g,b);L.push(b);const now=D.part(g);if(now!==p){p=now;if(D.over(g)<0){const k='on'+p;if(!got[k]||got[k].length>L.length)got[k]=[...L]}}if(D.over(g))break}
 if(D.over(g)<0){const k='in'+p;if(!got[k])got[k]=[...L]}}
fs.writeFileSync('lost-'+process.argv[2]+'.json',JSON.stringify(got));console.log(Object.entries(got).map(([k,v])=>k+':'+v.length+' spots '+D.restarts(v,Q,'normal')).join(' | '));

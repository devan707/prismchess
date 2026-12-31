// Part 3 with different players. node guard.mjs n ; O=overrides
import {D,at,sq,R,C,gap,rng,show} from './base.mjs';import {step} from './bot.mjs';
const who=(g,p)=>D.cells.find(s=>g.b[s]===p)??-1,SPOT=sq(24,4),T3=sq(24,5);
const reply=g=>D.play(g,D.moves(g)[0]);
// every wolf as soon as he (or she) can reach it, if that doesn't lose at once
function defend(g,m,r,stay){const L=D.moves(g).filter(q=>{if(D.kindles(g,q))return false;const z=D.play(D.clone(g),q);if(D.over(z))return false;const y=reply(D.clone(z));return D.over(y)>=0});if(!L.length||!D.men(g).length)return step(g,m,r,0,1);
 const dogs=D.hounds(g).map(x=>x.s),w=who(g,1),a=who(g,2),M=D.men(g);
 const sh=D.moves(g).filter(q=>{const d=D.dec(q);return d.kind===D.SHOOT&&g.fire[d.to]===201&&D.warm(g,d.from)}),on=M.filter(x=>g.fire[x.s]===201).length;if(on>=5&&sh.length)return step(g,m,r,0,1);
 const hit=L.filter(q=>{const d=D.dec(q);return dogs.includes(d.to)||d.mid>=0&&dogs.includes(d.mid)}).map(q=>{const z=D.play(D.clone(g),q),y=reply(D.clone(z));return[q,D.threats(y).size*10+gap(who(y,1),who(y,2))]}).sort((x,y)=>x[1]-y[1]);if(hit.length&&!stay)return hit[0][0];
 if(hit.length&&stay){const h=hit.filter(([q])=>{const z=D.play(D.clone(g),q);return gap(who(z,1),who(z,2))<=1});if(h.length)return h[0][0]}
 return step(g,m,r,0,1)}
function glued(g,m,r){const a=who(g,2);if(a!==SPOT||!D.men(g).length)return step(g,m,r,0,1);const M=D.men(g),sh=D.moves(g).filter(q=>{const d=D.dec(q);return d.kind===D.SHOOT&&g.fire[d.to]===201}),on=M.filter(x=>g.fire[x.s]===201).length;if(on>=5&&sh.length)return step(g,m,r,0,1);
 const L=D.moves(g).filter(q=>{const d=D.dec(q);if(d.from===a&&d.kind!==D.SHOOT||g.fire[d.to]===201&&d.kind===D.SHOOT)return false;const z=D.play(D.clone(g),q);if(gap(who(z,1),SPOT)>1&&gap(who(g,1),SPOT)<=1)return false;return!D.over(z)}),v=L.map(q=>{const z=D.play(D.clone(g),q),y=reply(D.clone(z));return[q,(D.over(y)<0?-1e3:0)-gap(who(z,1),SPOT)*9-D.hounds(z).length*5+r()]}).sort((x,y)=>y[1]-x[1]);return v[0][0]}
import {ahead} from './think.mjs';const END=sq(5,3),evA=g=>{if(D.part(g)>=6)return 1e4;const w=who(g,1),a=who(g,2);let v=-6*(D.dist[END][w]+D.dist[END][a])-2*Math.max(0,gap(w,a)-2);for(const x of D.hounds(g))for(const h of[w,a]){const e=gap(x.s,h);if(e<=2&&!D.lit(g,h))v-=x.low?7:3}return v};
const use=(g,q)=>{const d=D.dec(q);return !(d.kind===D.SHOOT&&!g.b[d.to])&&!D.kindles(g,q)};
const after=(g,o,r)=>r()<(o.slip??0)?(X=>X[r()*X.length|0])(D.moves(g).filter(q=>!D.over(D.play(D.clone(g),q)))):ahead(g,evA,(o.see??1)>.9?2:1,10,r,use);
export {after,defend,glued,who,reply};
const [,,N='60']=process.argv;const out=[];
if(process.argv[1].endsWith('guard.mjs'))for(const [name,o] of Object.entries({now:{slip:.0,see:1},careful:{slip:.03,see:.95},some:{slip:.08,see:.8},careless:{slip:.15,see:.6},guard:{f:1},beside:{f:2},glued:{f:3}})){const r=rng(name.length*77+5);let n=0,win=0,two=0,turns=0,burn=0,tk=0;const why={},T0=Date.now();
 while(n<+N&&Date.now()-T0<7000){n++;const g=at(2,sq(29,3),sq(29,4)),m={noshield:false};let t=0,ok=0,pair=0;while(t++<70){const q=m.shot&&!D.men(g).length&&D.part(g)===5?after(g,o,r):o.f===3?glued(g,m,r):o.f?defend(g,m,r,o.f===2):step(g,m,r,o.slip,o.see);D.play(g,q);if(D.over(g)){break}const told=[];D.hunt(D.clone(g),told);reply(g);if(D.over(g)){why[told.find(x=>x[3]==='took')?.[0]+(D.men(g).length?'':' after')]=(why[told.find(x=>x[3]==='took')?.[0]+(D.men(g).length?'':' after')]??0)+1;break}
   const low=D.hounds(g).filter(x=>x.low&&[1,2].some(p=>gap(x.s,who(g,p))<=2&&!D.lit(g,who(g,p)))).length;if(low>1)pair=1;if(D.part(g)>=6){ok=1;break}}win+=ok;two+=pair;turns+=ok?t:0}
 out.push(`${name} ${Math.round(100*win/n)}% (${n}, two at once ${Math.round(100*two/n)}%, ${Math.round(turns/(win||1))}t ${JSON.stringify(why).replace(/"/g,'')})`)}
if(process.argv[1].endsWith('guard.mjs'))console.log(process.env.TAG??'',out.join('\n   '));

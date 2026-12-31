// Part 2 on the real road: is there a way, and is the bridge needed? node solve2.mjs beam [maxshots] ; O=overrides
import {D,at,show,sq,R,C,gap,H} from './base.mjs';
const NEXT=sq(28,3);
export function solve(g0,beam=2000,{shots=5,max=34,stop=2,o0='',V=0}={}){const name=new Map();let lab=0;const g1=at(1,sq(41,3),sq(40,4));const grass=D.cells.filter(s=>R(s)>=30&&R(s)<39&&(g1.fire[s]===201||g1.fire[s]===200)).sort((a,b)=>b-a);for(const s of grass)if(!name.has(s)){const st=[s];name.set(s,String.fromCharCode(65+lab));while(st.length){const x=st.pop();for(const t of D.near[x])if(t>=0&&(g1.fire[t]===201||g1.fire[t]===200)&&!name.has(t)&&R(t)<39){name.set(t,name.get(s));st.push(t)}}lab++}
 let layer=[{g:g0,p:null,m:0,o:o0,ot:''}];const wins={},T0=Date.now();
 const score=g=>{const h=H(g);let v=0;for(const s of h){v+=D.dist[NEXT][s]*([1,2].some(p=>g.b[s]===p&&D.lamp(g,p)>0)?1.6:1);if(!D.lit(g,s))v+=1.5}v+=.6*gap(h[0],h[1]);for(const k of new Set(name.values())){const c=[...name].filter(([s,n])=>n===k&&g.fire[s]===201&&R(s)<Math.max(...h.map(R)));if(c.length)v+=1}return v+Math.random()};
 for(let t=1;t<=max&&layer.length;t++){const nx=new Map();for(const x of layer)for(const mv of D.moves(x.g)){const g=D.clone(x.g),d=D.dec(mv);let oo=x.o,ot=x.ot;const fl=d.kind===D.SHOOT&&g.fire[d.to]>=200&&g.fire[d.to]<203&&D.warm(g,d.from);
   if(fl||D.kindles(g,mv)){const e=(fl?'':'hand')+(name.get(d.to)??'w');if(process.env.NOW&&e.endsWith('w'))continue;oo+=e;ot+=`${e}${t}(${R(d.from)},${C(d.from)}>${R(d.to)},${C(d.to)}) `;if(oo.replaceAll('hand','').length>shots)continue}
   D.play(g,mv);if(D.over(g))continue;const got=D.torch(g,NEXT)<0;D.play(g,D.moves(g)[0]);if(D.over(g)||H(g).length<2)continue;
   if(got){if(Math.max(...H(g).map(s=>D.dist[NEXT][s]))<=3){const w=wins[oo]??={t,ot,w:{p:x,m:mv}}}continue}
   if(process.env.BR&&t>+process.env.BR&&D.wood(g,sq(39,2)))continue;const k=oo+'|'+Buffer.from(g.b).toString('latin1')+Buffer.from(g.fire).toString('latin1')+D.hounds(g).map(h=>h.s+(h.low?'!':'')).sort().join()+D.lamp(g,1)+'/'+D.lamp(g,2);if(!nx.has(k))nx.set(k,{g,p:x,m:mv,o:oo,ot})}
  const by={};for(const e of nx.values())(by[e.o]??=[]).push(e);const n=Object.keys(by).length;layer=[];for(const l of Object.values(by)){const c=Math.max(60,beam/n|0);if(l.length<=c)layer.push(...l);else{for(const e of l)e.s=score(e.g);l.sort((a,b)=>a.s-b.s);layer.push(...l.slice(0,c))}}
  if(V)console.log(t,layer.length,n,Object.keys(by).slice(0,12).join(' '),'top row',Math.min(...layer.map(e=>Math.max(...H(e.g).map(R)))));
  if(Object.keys(wins).length&&t>stop+Math.min(...Object.values(wins).map(w=>w.t)))break;if(Date.now()-T0>(+process.env.SECS||50)*1000){console.log('time',t);break}}
 return wins}
export const line=x=>{const l=[];while(x?.p){l.unshift(x.m);x=x.p}return l};
if(process.argv[1].endsWith('solve2.mjs')){const g0=at(1,sq(41,3),sq(40,4),+(process.env.LAMP??0)),w=solve(g0,+process.argv[2]||1500,{shots:+(process.argv[3]??5),V:+process.env.V||0});
 console.log(process.env.O??'',Object.entries(w).sort((a,b)=>a[1].t-b[1].t).slice(0,10).map(([k,x])=>`${k}@${x.t}: ${x.ot}`).join('\n')||'no win')}

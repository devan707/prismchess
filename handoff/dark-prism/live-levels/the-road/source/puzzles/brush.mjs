// Part 2 of Devan's rewrite: a path burnt through the brush. node brush.mjs MAP '{"fuel":8,"flame":2,"ember":5}' beam [only sequence] [show]
import {D,Q} from './real.mjs';
const TOP=["  D    ","~~=~~~~","~~=~~~~","~~=~~~~","......T","T...SR.",".......","u......",".......",".......","......."];
export const M={
A:["R..u..T","R.....T","~~~w~~~","R..h..T","R:::::T","R:::::T","R.h.h.T","R:::::T","R:::::T","R.....T","R:::::T","R:::::T","R.....T","R.At..T","R..W..T"],
B:["R..u..T","R.....T","R..h..T","R:::::T","R:::::T","R.h.h.T","R:::::T","R:::::T","R.....T","R:::::T","R:::::T","R.....T","R.At..T","R..W..T"],
D:["R..u..T","R.....T","Rhh.hhT","R:::::T","R:::::T","R.h.h.T","R:::::T","R:::::T","R.h.h.T","R.....T","R.At..T","R..W..T"],
E:["R..u..T","Rh.h.hT","R:::::T","R:::::T","Rh.h.hT","R:::::T","R:::::T","R.h.h.T","R.....T","R.At..T","R..W..T"],
F:["R..u..T","R.....T","RThhhTT","RT:::TT","RT:::TT","RThhhTT","RT:::TT","RT:::TT","RTh.hTT","R.....T","R.At..T","R..W..T"],
G:["R..u..T","R.....T","RThhhTT","RT:::TT","RT:::TT","RT.h.TT","RT:::TT","RT:::TT","RT...TT","R.....T","R.At..T","R..W..T"],
H:["R..u..T","R.hhh.T","RT:::TT","RT:::TT","RThhhTT","TT:::RT","TT:::RT","TT...RT","T.....T","T.At..T","T..W..T"],
I:["R..u..T","R.hhh.T","TTT:::T","TTT:::T","TT.hhhT","TT:::TT","TT:::TT","R.hh.TT","R:::TTT","R:::TTT","R....TT","R.At..T","R..W..T"],
J:["R..u..T","R.hhh.T","RTT:::T","RTT:::T","RT.hhhT","RT:::TT","RT:::TT","RThh.TT","R.....T","R.At..T","R..W..T"],
K:["R..u..T","R.....T","TTTbbbT","TTT:::T","TT.hhhT","TTbbbTT","TT:::TT","T.hhh.T","R:::TTT","R:::TTT","R.....T","R.At..T","R..W..T"],
L:["R..u..T","R.....T","TT:bb:T","TT::::T","TT.hhhT","TTbbbTT","TT:::TT","T.hhh.T","R:::TTT","R:::TTT","R.....T","R.At..T","R..W..T"],
P:["R..u..T","R.....T","TTTbbbT","TTT:::T","TT.hhhT","TTbbbTT","TT:::TT","T.hhh.T","R:::TTT","R:::TTT","R.....T","~~~w~~~","..At...","...W...",".......","..h.h..",".h...h."],
N:["R..u..T","R.....T","TTTbbbT","TTT:::T","TT.hhhT","TTbbbTT","TT:::TT","T.....T","R.h.h.T","R.....T","R.At..T","R..W..T"],
K3:["R..u..T","R.....T","TTTbbbT","TTT:::T","TT.hhhT","TTbbbTT","TT:::TT","T.hhh.T","RbbbTTT","R:::TTT","R.....T","R.At..T","R..W..T"],
Q1:["T..u..T","T.....T","TRR.RTT","T.....T","T.RRR.T","T..h..T","TR.R.hT","T..R.RT","T.R...T","T....RT","T..t..T","T.AW..T","T.....T"],
Q2:["T..u..T","TTT.TTT","T.....T","T.TRT.T","T.h...T","TRR.RRT","T..h..T","T.RTR.T","T.....T","TT.R.TT","T..t..T","T.AW..T","T.....T"],
G0:["T..u..T", "......T", "T.T...T", "Th...hT", "TR..R.T", "T.....T", "T...R.T", "TT.....", "T...T.T", "T.....T", "T..t..T", "T.AW..T", "T.....T"],
G1:["T..u..T", "T.....T", "TTRh.RT", "......T", "TRR...T", "T..h..T", "TT..R..", ".T....T", "T.T..TT", "......T", "T..t..T", "T.AW..T", "......."],
G2:["T..u..T", "T.T...T", "TT....T", "..h..h.", "TT..T.T", "T......", "h.RTT.T", "..T...T", "T...T.T", "T.....T", "T..t..T", "T.AW...", "......T"],
G3:["T..u..T", "R......", ".RR...T", "...h.hT", "T..T..T", "T..hh.T", "T....RT", "T.R...T", "T.R.R..", ".....RT", "T..t..T", "T.AW...", "T......"],
G4:["T..u..T", "T.T...T", "T.R.RT.", ".h.....", "T.h.T.T", "......T", "R...T.T", "....h.T", "R.....T", "T.....T", "...t..T", "T.AW...", "T.....T"],
G5:["T..u...", "T......", "TTT...T", "T.h...T", ".Th.hTT", "T..h...", "TRT...T", "......T", "T....RT", "T...R.T", "T..t..T", "T.AW..T", "......T"],
G6:["...u..T", "T.....T", "..T.h.R", "h......", "....TT.", "..T....", "..R..Th", "T.....T", "..R...T", "T......", "...t...", "..AW...", "T......"],
A2:["T..u..T","T.T...T","TT....T","T.h..hT","TT..T.T","T.....T","ThRTT.T","T.T...T","T...T.T","T.....T","T..t..T","T.AW..T","T.....T"],
A5:["T..u..T","T.....T","TTT...T","T.h...T","TTh.hTT","T..h..T","TRT...T","T.....T","T....RT","T...R.T","T..t..T","T.AW..T","T.....T"],
BR:["R..u..T","R.....T","TTTbbbT","TTT:::T","TT.hhhT","TTbbbTT","TT:::TT","T.hhh.T","RbbbTTT","R:::TTT","R.....T","~~w~~~~","..t.A..","...W...",".h.h.h.","h..h..h"],
BS:["R..u..T","R.....T","TTTbbbT","TTT:::T","TT.hhhT","TTbbbTT","TT:::TT","T.hhh.T","RbbbTTT","R:::TTT","R.....T","~~w~~~~","..t.A..","...W...","h.h.h.h"],
C:["R..u..T","R.h.h.T","R:::::T","R:::::T","R.h.h.T","R:::::T","R:::::T","R.....T","R.At..T","R..W..T"],
};
export const quest=(m,o)=>({...Q,levels:undefined,map:[...TOP,...m],hunt:{...D.drawn(Q,'normal').hunt,jailer:undefined,bolt:0,walk:0,save:99,start:900,every:900,then:900,ring:0,quiet:1,cap:0,far:99,fuel:o.fuel??8,flame:o.flame??2,ember:o.ember??5,arrow:o.noarrow?0:2,relight:o.relight??2,barefire:0,hands:o.hands??1,dark:1,pack:o.pack?{from:1,every:o.pack,max:o.pmax??10,cols:[1,3,5,2,4]}:undefined,...(o.hunt??{})}});
const R=s=>s/7|0,C=s=>s%7,gap=(a,b)=>Math.max(Math.abs(R(a)-R(b)),Math.abs(C(a)-C(b)));
export const show=g=>{let s='';for(let r=11;r<D.ROWS;r++){for(let c=0;c<7;c++){const i=r*7+c,b=g.b[i],f=g.fire[i];s+=b===1?'W':b===2?'A':b===D.HOUND?'h':f>240?',':D.burning(g,i)?'*':f===200?'b':f===201?':':f===202?'=':f===203?'x':D.torch(g,i)>=0?'u':D.isOpen(i)?'.':'#'}s+='\n'}return s};
export function solve(m,o,beam=2000){if(o.h!==undefined){let k=o.h.split(',').map(Number);m=m.map((l,r)=>l.includes('h')&&!(k.includes(r))?l.replaceAll('h','.'):l)}const q=quest(m,o),g0=D.start(q);const NEXT=(11)*7+m[0].indexOf('u'),name=new Map();let lab=0;const grass=D.cells.filter(s=>g0.fire[s]===201||g0.fire[s]===200).sort((a,b)=>b-a);for(const s of grass)if(!name.has(s)){const st=[s];name.set(s,String.fromCharCode(65+lab));while(st.length){const x=st.pop();for(const t of D.near[x])if(t>=0&&(g0.fire[t]===201||g0.fire[t]===200)&&!name.has(t)){name.set(t,name.get(s));st.push(t)}}lab++}
 const wood=D.cells.filter(s=>g0.fire[s]===202);let layer=[{g:o.g0??g0,p:null,m:0,o:o.o0??'',ot:''}];const wins={},maxT=o.max??34;let deaths=0;
 const H=g=>D.cells.filter(s=>g.b[s]&&g.b[s]<=3),score=g=>{const h=H(g);let v=0;for(const s of h){v+=D.dist[NEXT][s]*(D.lamp(g,g.b[s])>0?1.6:1);if(!D.lit(g,s))v+=1.5}v+=.6*gap(h[0],h[1]);for(const k of new Set(name.values())){const c=[...name].filter(([s,n])=>n===k&&g.fire[s]===201&&R(s)<Math.max(...h.map(R)));if(c.length)v+=1}return v+Math.random()};
 for(let t=1;t<=maxT&&layer.length;t++){const nx=new Map();for(const x of layer)for(const mv of D.moves(x.g)){const g=D.clone(x.g),dd=D.dec(mv);let oo=x.o,ot=x.ot;const fl=dd.kind===D.SHOOT&&name.has(dd.to)&&g.fire[dd.to]<203&&g.fire[dd.to]>=200,sh=dd.kind===D.SHOOT;if(sh&&!fl&&g.b[dd.to]===0&&!wood.includes(dd.to))continue;
   if(fl||D.kindles(g,mv)){const n=name.get(dd.to)??'w';const e=(fl?'':'hand')+n;oo+=e;ot+=e+t+' ';if(o.seq!==undefined&&!o.seq.startsWith(oo))continue;if(oo.length>(o.shots??5))continue}
   if(o.together&&t>2){}if(o.notake&&![1,2].some(p=>D.lamp(g,p)>0)){D.play(g,mv);if(D.torch(g,NEXT)>=0&&[1,2].some(p=>D.lamp(g,p)>0))continue}else D.play(g,mv);if(D.over(g)){deaths++;continue}const got=D.torch(g,NEXT)<0;if(got){const h=H(g);if(h.length<2)continue;D.play(g,D.moves(g)[0]);if(D.over(g)||H(g).length<2)continue;if(Math.max(...H(g).map(s=>D.dist[NEXT][s]))<=(o.near??3)){const w=wins[oo]??={t,ot,n:0,k:[],w:{p:x,m:mv}};w.n++;}continue}
   D.play(g,D.moves(g)[0]);if(D.over(g)||H(g).length<2){deaths++;continue}
   const k=oo+'|'+Buffer.from(g.b).toString('latin1')+Buffer.from(g.fire).toString('latin1')+Array.from(g.pack.subarray(0,g.tale[1]*2)).join()+D.lamp(g,1)+'/'+D.lamp(g,2);if(!nx.has(k))nx.set(k,{g,p:x,m:mv,o:oo,ot})}
  const by={};for(const e of nx.values())(by[e.o]??=[]).push(e);const n=Object.keys(by).length;layer=[];for(const l of Object.values(by)){const c=Math.max(60,beam/n|0);if(l.length<=c)layer.push(...l);else{for(const e of l)e.s=score(e.g);l.sort((a,b)=>a.s-b.s);layer.push(...l.slice(0,c))}}if(Object.keys(wins).length&&t>(o.stop??2)+Math.min(...Object.values(wins).map(w=>w.t)))break;if(process.env.V)console.log(t,layer.length,n,Math.min(...layer.map(e=>Math.max(...H(e.g).map(R))))-11)}
 return{wins,deaths,q,g0,layer,NEXT}}
export const line=x=>{const l=[];while(x?.p){l.unshift(x.m);x=x.p}return l};
if(process.argv[1]?.endsWith('brush.mjs')){const[,,n,oj,b='2000',sh]=process.argv,o=JSON.parse(oj??'{}'),t0=Date.now(),r=solve(M[n],o,+b);console.log(n,oj,Object.entries(r.wins).sort((a,b)=>a[1].t-b[1].t).map(([k,w])=>`${k||'none'}@${w.t} (${w.ot.trim()})`).slice(0,14).join('; ')||'no win',((Date.now()-t0)/1000|0)+'s');
 if(sh){const w=r.wins[sh==='1'?Object.entries(r.wins).sort((a,b)=>a[1].t-b[1].t)[0]?.[0]:sh];if(w){const g=D.start(r.q);let i=0;for(const m of line({p:w.w.p,m:w.w.m})){i++;const d=D.dec(m);console.log('turn',i,'lamp',D.lamp(g,1),D.lamp(g,2),d.kind===D.SHOOT?'SHOT':'',d.from>0?'WA'[g.b[d.from]-1]:'wait',`${R(d.from)-11},${C(d.from)}>${R(d.to)-11},${C(d.to)}`);console.log(show(g));D.play(g,m);D.over(g)||D.play(g,D.moves(g)[0])}}}}

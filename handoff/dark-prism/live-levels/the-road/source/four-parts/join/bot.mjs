// Plays the whole road, part by part, on the real rules. node bot.mjs part games slip see seed [plan]  (part 1..4, or all)
import {D,Q,at,show,sq,R,C,gap,H,rng} from './base.mjs';import {brush} from './brush.mjs';
const T1=sq(43,2),T2=sq(28,3),T3=sq(24,5),T4=sq(5,3),SPOT=sq(24,4);
const who=(g,p)=>D.cells.find(s=>g.b[s]===p)??-1,lampOf=g=>Math.max(D.lamp(g,1),D.lamp(g,2));
const danger=(g,h)=>{let v=0;for(const x of D.hounds(g)){const e=gap(x.s,h);if(e<=2)v-=x.low?10:4;else if(e===3)v-=2}return v};
const V={
 0(g,m){const T1=D.order()[D.part(g)+1];const w=who(g,1),a=who(g,2);let v=-6*(D.dist[T1][w]+D.dist[T1][a])+(m.rush||m.split?300:D.lit(g,w)&&D.lit(g,a)?300:150)*D.part(g);if(!lampOf(g))v-=25;for(const h of[w,a])v+=D.lit(g,h)?9:danger(g,h);v-=4*D.hounds(g).length+1.5*Math.max(0,gap(w,a)-1);if(m.split)v+=8*Math.min(3,gap(w,a))+1.5*Math.max(0,gap(w,a)-1);return v},
 2(g){const w=who(g,1),a=who(g,2);let v=-5*D.dist[SPOT][a]-3*D.dist[sq(25,2)][w];for(const h of[w,a])v+=D.lit(g,h)?4:danger(g,h);return v},
 3(g,m){const w=who(g,1),a=who(g,2),M=D.men(g),dogs=D.hounds(g);let v=-6*M.length-7*dogs.length;if(M.length){v-=(m.shot?1.2:4)*gap(a,SPOT)*1+(D.dist[SPOT][a]>3?4*D.dist[SPOT][a]:0);for(const x of dogs){const da=gap(x.s,a),dw=gap(x.s,w);if(!D.lit(g,a))v-=da<=2?(x.low?9:4):da<=3?2:0;if(!D.lit(g,w))v-=dw<=2&&x.low?6:0}for(const x of M){if(gap(x.s,a)<=1)v-=8;if(gap(x.s,w)<=1)v-=3}if(w>=0&&R(w)<=23)v-=20;v-=.8*Math.max(0,gap(w,a)-2);return v}
  for(const h of[w,a])v+=D.lit(g,h)?1:danger(g,h);if(dogs.length)return v-.5*gap(w,a);const S=D.THINGS[0].s;if(!D.bears(g)&&!m.noshield)return v+300-4*D.dist[S][w]-2*D.dist[T4][a];return v+400-4*(D.dist[T4][w]+D.dist[T4][a])},
 4(g){const w=who(g,1),a=who(g,2),L=lampOf(g),dogs=D.hounds(g);let v=-20*dogs.length;if(L>0){for(const h of[w,a])v-=3*Math.max(0,R(h)-7);v-=3*Math.max(0,gap(w,a)-1);if(gap(w,a)>1)v-=20;for(const h of [w,a])if(!D.lit(g,h))v+=danger(g,h)}else for(const h of[w,a]){v-=3*Math.max(0,R(h)-6);for(const x of dogs){const d=gap(x.s,h);if(d<=2)v-=x.low?30:14;else if(d===3)v-=5}}return v}};
export function step(g,m,r,slip,see){const part=Math.max(0,D.part(g)-2);m.seen??=new Map();let L=D.moves(g);
 if(part===3){const M=D.men(g),on=M.filter(x=>g.fire[x.s]===201).length;L=L.filter(q=>{const d=D.dec(q);if(d.kind===D.SHOOT&&g.fire[d.to]===201)return false;if(M.length&&d.to===T3)return false;return !D.kindles(g,q)});
  L=L.filter(q=>D.dec(q).to!==T4||gap(who(g,1),who(g,2))<=3);
  if(M.length&&!m.nofire&&!m.shot){const sh=D.moves(g).filter(q=>{const d=D.dec(q);return d.kind===D.SHOOT&&g.fire[d.to]===201&&D.warm(g,d.from)}),need=m.need??=Math.min(5,(m.nerve??5));if(sh.length&&on>=need){m.shot=1;m.shotAt=D.since(g);m.on=on;return sh.find(q=>M.some(x=>x.s===D.dec(q).to))??sh[0]}}}
 if(part===4)L=L.filter(q=>D.dec(q).kind!==D.SHOOT||g.b[D.dec(q).to]);
 if(r()<slip){const X=L.filter(q=>!D.over(D.play(D.clone(g),q)));return X[r()*X.length|0]}
 let b=-1e9,mv;for(const q of L){const z=D.play(D.clone(g),q);let v;if(D.over(z))v=-1e6;else{const y=D.play(D.clone(z),D.moves(z)[0]),bad=D.over(y)<0,cut=r()>see;if(D.over(y)>0)v=1e6;else if(bad&&!cut)v=-1e5;else{const o=bad||cut?z:y;const f=V[Math.max(0,D.part(o)-2)===1?0:Math.max(0,D.part(o)-2)]??V[0];v=Math.max(0,D.part(o)-2)!==part&&!(part===2&&Math.max(0,D.part(o)-2)===3)?5e4:f(o,m)+(part===2&&Math.max(0,D.part(o)-2)===3?1000:0)}}v+=r()*2.5-5*(m.seen.get(D.part(g)+':'+who(z,1)+','+who(z,2)+','+lampOf(z)>0)??0);if(v>b){b=v;mv=q}}return mv}
/** One go at a part. Returns {ok,g,t,list} */
export function part(k,g,m,r,slip,see,max=80){let t=0;const list=[];const goal=()=>k===4?false:D.part(g)-2>=(k===3?4:k);while(t++<max){let q;
  if(k===2)q=brush(g,r);
  else q=step(g,m,r,slip,see);
  if(process.env.TR){const d=D.dec(q);console.log(`t${t} part ${D.part(g)} since ${D.since(g)} lamp ${lampOf(g)} ${['move','shot','light','wait'][Math.min(3,d.kind)]} ${R(d.from)},${C(d.from)}>${R(d.to)},${C(d.to)}`);console.log(show(g,...({1:[40,54],2:[28,44],3:[11,31],4:[4,14]}[k])))}
  const was=D.men(g).length;D.play(g,q);list.push(q);if(D.over(g))return{ok:0,g,t,list,why:'self'};const b=D.moves(g)[0];const told=[];D.hunt(D.clone(g),told);D.play(g,b);list.push(b);if(D.over(g)>0)return{ok:1,g,t,list};if(D.over(g)<0)return{ok:0,g,t,list,why:(k===1?D.part(g)+' ':'')+(told.find(x=>x[3]==='took')?.[0]??'?')+(k===3?(m.shot?' after':' before'):k===4?(lampOf(g)?' light':' dark'):'')};if(goal())return{ok:1,g,t,list}}return{ok:0,g,t,list,why:'late'}}
if(process.argv[1].endsWith('bot.mjs')){const[,,k0,N='100',slip='.05',see='.9',seed='1',plan='']=process.argv,r=rng(+seed*31+5),T0=Date.now(),L=(+process.env.SECS||45)*1000,why={},T=[];let n=0,win=0,x={};
 const begin=k=>k===1?at(0):k===2?at(1,sq(44,3),sq(43,4)):k===3?(()=>{const g=at(2,sq(29,3),sq(29,4));return g})():at(4,sq(6,2),sq(6,4),0,plan.includes('bare')?0:1);
 while(n<+N&&Date.now()-T0<L){n++;const m={nofire:plan.includes('nofire'),split:plan.includes('split'),rush:plan.includes('rush'),nerve:+(plan.match(/nerve(\d)/)?.[1]??5),noshield:plan.includes('bare')};const k=+k0,g=begin(k);const e=part(k,g,m,r,+slip,+see);if(e.ok){win++;T.push(e.t);const h=k===4?D.tale(g).took:lampOf(g);x[h]=(x[h]??0)+1}else why[e.why]=(why[e.why]??0)+1}
 T.sort((a,b)=>a-b);console.log('part',k0,plan,'slip',slip,'see',see,`won ${win}/${n} = ${Math.round(100*win/n)}%`,'turns',T[T.length>>1],JSON.stringify(why),k0==='4'?'killed':'light left',JSON.stringify(x),process.env.O??'')}

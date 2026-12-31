import {quest} from './road.mjs';
export const rng=s0=>()=>{s0=s0+0x6D2B79F5|0;let t=Math.imul(s0^s0>>>15,1|s0);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
/** What a position looks like to somebody. plan: shield first? pair: how much he likes his heroes together */
export function value(X,g,o){
  if(g.over>0)return 1e5-g.t*10;if(g.over<0)return -1e5+g.t;
  let v=0;const heroes=['W','A','Z'];
  for(const p of heroes){const s=g[p];if(s===-2){v+=60;continue}if(s<0)continue;
    if(p==='Z'&&X.Q.last&&(g.W>=0||g.A>=0)){v-=2*Math.max(0,X.toDoor[s]-5);continue}
    const wantsShield=p==='W'&&!g.sh&&X.shield>=0&&(X.Q.need||(g.act===1?o.shield1:o.shield2));
    v-=6*(wantsShield?X.toShield[s]+X.toDoor[X.shield]:X.toDoor[s])}
  if(g.sh)v+=o.never||o.late&&g.act===1?-900:25;v+=(o.kill??14)*g.took;for(const k of g.gs)if(k.s<0)v+=8;
  if(g.act===2&&!g.bow&&X.Q.bow)v+=40;
  if(g.act===2)v-=(o.fallCost??0);
  if(o.pair){const a=heroes.filter(p=>g[p]>=0).map(p=>[g[p]/X.W|0,g[p]%X.W]);for(let i=0;i<a.length;i++)for(let j=0;j<i;j++)v-=o.pair*Math.max(0,Math.max(Math.abs(a[i][0]-a[j][0]),Math.abs(a[i][1]-a[j][1]))-2)}
  return v}
/** A first-time player: sees the red lines now (and misses some), takes what he can, else walks on. No thinking ahead. */
export function newbie(X,g,o,R){let b=[-1e9];for(const m of X.moves(g)){const z=X.play(X.clone(g),m);let v=value(X,z,o)+R()*8;if(!z.over){const D=new Set(X.danger(z).map(p=>p[0]));for(const p of D)if(R()<(p===m[0]?.97:o.eye??.85))v-=300}
  if(m[3]===3){const D=X.danger(g).length;v+=D?120:-20}
  if(m[3]===2)v-=10;v-=5*(o.been?.get(X.key(z).split(',').slice(0,3).join())??0);if(v>b[0])b=[v,m]}return b[1]}
/** Thinks n turns ahead: he knows how the hounds will run. */
export function thinker(X,g,o,R,n){
  const go=(g,n)=>{if(g.over||!n)return value(X,g,o);let b=-1e9;const L=X.moves(g).map(m=>{const z=X.play(X.clone(g),m);X.enemies(z);return[value(X,z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,o.width??10);for(const [,z] of L)b=Math.max(b,go(z,n-1));return b};
  let b=[-1e9];const L=X.moves(g).map(m=>{const z=X.play(X.clone(g),m);X.enemies(z);return[value(X,z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,(o.width??10)*2);
  for(const [,z,m] of L){const v=go(z,n-1)+R()*(o.noise??2)-4*(o.been?.get(X.key(z).split(',').slice(0,3).join())??0);if(v>b[0])b=[v,m]}return b[1]}
export function game(X,o,R,max=90,each){const g=X.begin();o={...o,been:new Map()};const st={threat:0,two:0,turns:0,fallT:0,sh1:0,takes1:0,near:0,close:0};
  while(!g.over&&st.turns<max){const D=new Set(X.danger(g).map(p=>p[0])).size;if(g.act===1||g.t-g.wave>3){st.close++;if(D)st.threat++;if(D>1)st.two++}
    const a=g.act;(st.hist??=[]).push(X.clone(g));if(st.hist.length>5)st.hist.shift();st.prev=a===2||1?X.clone(g):null;const m=o.idle&&a===1?['-',-1,-1,2,0]:(o.n?thinker(X,g,o,R,o.n):newbie(X,g,o,R));each?.(g,m);X.play(g,m);const shot=g.over;const log=[];if(!g.over)X.enemies(g,log);if(a===1&&g.act===2)st.why=log.at(-1)?.[0]??'guard';st.turns++;
    const k=X.key(g).split(',').slice(0,3).join();o.been.set(k,(o.been.get(k)||0)+1);
    if(a===1&&g.act===2){st.fallT=g.t;st.sh1=g.sh;st.takes1=g.took;st.far=Math.min(...['W','A'].map(p=>X.toDoor[g[p]]));st.farW=X.toDoor[g.W];st.farA=X.toDoor[g.A]}}
  if(g.over<0){st.way=X.moves(st.prev).some(m=>{const z=X.play(X.clone(st.prev),m);X.enemies(z);return z.over>=0})}if(g.over<0&&o.fair){const live=(g,n)=>{if(g.over)return g.over>0;if(!n)return true;const L=X.moves(g).map(m=>{const z=X.play(X.clone(g),m);X.enemies(z);return z}).filter(z=>z.over>=0).map(z=>[new Set(z.over?[]:X.danger(z).map(p=>p[0])).size*100-value(X,z,o)/10,z]).sort((a,b)=>a[0]-b[0]).slice(0,10);return L.some(z=>live(z[1],n-1))};
   st.doom=9;for(let k=1;k<=st.hist.length;k++)if(live(st.hist.at(-k),Math.min(k+1,4))){st.doom=k;break}}
  st.by=st.why;delete st.hist;delete st.prev;st.over=g.over;st.sh=g.sh;st.took=g.took;st.act=g.act;return st}
export function many(Q,o,N=60,seed=1,max){const X=quest(Q),R=rng(seed);const S=[];for(let i=0;i<N;i++)S.push(game(X,o,R,max));
  const p=f=>(100*S.filter(f).length/N).toFixed(0).padStart(3)+'%',a=(f,T=S)=>T.length?(T.reduce((q,s)=>q+f(s),0)/T.length).toFixed(1):'-';const F=S.filter(s=>s.act===2);
  if(o.fair){const L=S.filter(s=>s.over<0);const T={};for(const s of L)T[s.doom]=(T[s.doom]??0)+1;const bk=(n,f)=>{const q=F.filter(f);return n+': '+q.length+' games, won '+(100*q.filter(s=>s.over>0).length/Math.max(1,q.length)).toFixed(0)+'%'};return JSON.stringify({saveableTurnsBefore:Object.fromEntries(Object.entries(T).map(([k,v])=>[k,(100*v/L.length).toFixed(0)+'%'])),fellBy5:p(s=>s.fallT<=5),guardFell:p(s=>s.by==='guard'),took:[bk('0-2',s=>s.takes1<3),bk('3-6',s=>s.takes1>2&&s.takes1<7),bk('7+',s=>s.takes1>6)]})}
  return `won ${p(s=>s.over>0)} lost ${p(s=>s.over<0)} open ${p(s=>!s.over)} | fell ${p(s=>s.act===2)} at ${a(s=>s.fallT,F)} (${Math.min(...F.map(s=>s.fallT))}-${Math.max(...F.map(s=>s.fallT))}) took ${a(s=>s.takes1,F)} shield ${p(s=>s.sh1)} left ${a(s=>s.farW+s.farA,F)} | turns ${a(s=>s.turns)} threat ${(100*S.reduce((q,s)=>q+s.threat,0)/S.reduce((q,s)=>q+s.close,0)).toFixed(0)}% two ${(100*S.reduce((q,s)=>q+s.two,0)/S.reduce((q,s)=>q+s.close,0)).toFixed(0)}% shield end ${p(s=>s.sh)} | a way out on the last turn in ${(100*S.filter(s=>s.over<0&&s.way).length/Math.max(1,S.filter(s=>s.over<0).length)).toFixed(0)}% of losses`}

// Computer players for The Gate, on the game's own rules (engine.js). Not people.
import {Dungeon as D} from './engine.js';import {DUNGEONS} from '/home/claude/prismchess/src/quests/frame/dungeons.js';
export {D};export const Q=DUNGEONS.find(q=>q.id==='the-gate');
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const gap=(a,b)=>{const W=D.WIDE;return Math.max(Math.abs((a/W|0)-(b/W|0)),Math.abs(a%W-b%W))};
const at=(g,p)=>D.cells.find(s=>g.b[s]===p)??-1;
const color=s=>((s/D.WIDE|0)+s%D.WIDE)%2;let zc=null;
const DS=()=>D.cells.filter(s=>D.dist[D.DOOR][s]===1);
/** Everybody has to get there: the best way to share the squares at the gate, the Wizard only on his own color. */
function share(g){const L=DS(),H=[1,2,3].map(p=>[p,at(g,p)]).filter(h=>h[1]>=0),wz=at(g,3),c=wz>=0?color(wz):0;let best=99,here=0;
 const go=(i,used,sum)=>{if(sum>=best)return;if(i===H.length){best=sum;return}const[p,h]=H[i];for(const t of L)if(!used.includes(t)&&(p!==3||color(t)===c))go(i+1,[...used,t],sum+gap(h,t))};go(0,[],0);for(const[,h]of H)if(D.dist[D.DOOR][h]===1)here++;return{far:best>90?20:best,here,n:H.length}}
export function valueEach(g,o={}){const w=D.over(g);if(w>0)return 1e5-g.tale[1]*30;if(w<0)return -1e5+g.tale[1]*10;const k=o.go??1,B=D.bones(g),hs=[0,at(g,1),at(g,2),at(g,3)],L=DS();let v=0;const T=g.tale[0]>>9,more=(D.RISE.all??0)>T;v+=16*T*k;
 for(const p of[1,2,3]){const h=hs[p];if(D.pulled(g,p)){v+=75;if(more&&h>=0){const f=Math.min(...L.map(t=>gap(t,h)));v+=(f===0?12:-3*f)*k}if(h>=0){v+=45;if(D.strikers(g,h))v-=25;const b=B.find(b=>b.s===h);if(b&&!b.who)v+=11;const left=[1,2,3].filter(q=>!D.pulled(g,q)&&hs[q]>=0).map(q=>hs[q]);if(left.length)v-=.8*Math.min(...left.map(q=>gap(q,h)))}continue}
  const c=color(h),far=Math.min(...L.filter(t=>(p!==3||color(t)===c)&&!(g.b[t]&&g.b[t]<=3&&t!==h)).map(t=>gap(t,h)),12);v-=6*far*k;v+=(far===0?14:0)*k+22*D.count(g,p)*k;if(D.strikers(g,h))v-=60;if(B.some(b=>b.s===h&&!b.who))v+=6}
 const alive=hs.slice(1).filter(h=>h>=0),need=[1,2,3].filter(p=>!D.pulled(g,p)).map(p=>hs[p]);for(const s of D.cells)if(g.b[s]>3){v-=7;const q=Math.min(...need.map(h=>gap(s,h)));if(q<=2)v-=5;if(!g.stun[s]&&D.dist[D.DOOR][s]<=3)v-=2}
 for(const b of B)if(!b.held)v+=Math.min(b.n,6)*.8;if(!g.rest[3]&&hs[3]>=0)v+=10;
 if(o.pair)for(const[a,b]of[[1,2],[2,3],[1,3]])if(hs[a]>=0&&hs[b]>=0)v-=o.pair*Math.max(0,gap(hs[a],hs[b])-(o.gap??1));return v}
export function valueAll(g,o={}){if(D.RISE.mode==='each')return valueEach(g,o);const w=D.over(g);if(w>0)return 1e5-g.tale[1]*30;if(w<0)return -1e5+g.tale[1]*10;const k=o.go??1,hs=[0,at(g,1),at(g,2),at(g,3)],B=D.bones(g),R=D.RISE,sh=share(g),fatal=R.lose==='any';
 const need=R.hold,per=R.mode==='soft'?1:3;let v=-(o.each??4.5)*sh.far*k+(sh.here*7+(sh.here===3?20:0))*k+30*g.tale[0]*k/(R.mode==='soft'?2:1);
 for(const i of[1,2,3]){const h=hs[i],worth=fatal||i===2&&(R.lose??'prince')==='prince'?0:110;if(h>=0){v+=worth;if(D.strikers(g,h))v-=worth?48:60;if(B.some(b=>b.s===h&&b.who===0))v+=6;if(R.rescue&&B.some(b=>b.s===h&&b.who))v+=70}else if(R.rescue){const b=B.find(b=>b.who===i);if(b)v+=20-3*Math.min(...[1,2,3].filter(p=>hs[p]>=0).map(p=>gap(hs[p],b.s)));}}
 const alive=hs.slice(1).filter(h=>h>=0);for(const s of D.cells)if(g.b[s]>3){v-=7;const q=Math.min(...alive.map(h=>gap(s,h)));if(q<=2)v-=4;if(!g.stun[s]&&D.dist[D.DOOR][s]<=3)v-=2}
 for(const b of B)if(!b.held)v+=Math.min(b.n,6)*.8;if(!g.rest[3]&&hs[3]>=0)v+=10;
 if(o.pair)for(const[a,b]of[[1,2],[2,3],[1,3]])if(hs[a]>=0&&hs[b]>=0)v-=o.pair*Math.max(0,gap(hs[a],hs[b])-(o.gap??1));return v}
export function value(g,o={}){if(D.RISE.mode&&!o.by)return valueAll(g,o);const w=D.over(g);if(w>0)return 1e5-g.tale[1]*30;if(w<0)return -1e5+g.tale[1]*10;const A=at(g,2),dd=s=>D.dist[D.DOOR][s],k=o.go??1,B=D.bones(g);const near=Math.min(...(o.by??[1,2,3]).map(p=>at(g,p)).filter(h=>h>=0).map(dd),30);let v=-9*near*k+(near===1?22:0)*k+30*g.tale[0]*k;
 if(D.strikers(g,A))v-=60;const hs=[0,at(g,1),A,at(g,3)];
 for(const i of[1,3]){const h=hs[i];if(h>=0){v+=70;if(D.strikers(g,h))v-=38;v-=.8*gap(h,A)+.7*dd(h);if(B.some(b=>b.s===h))v+=9}else if(B.some(b=>b.who===i))v-=5}
 for(const s of D.cells)if(g.b[s]>3){v-=7;if(gap(s,A)<=2)v-=5;if(!g.stun[s]&&dd(s)<=dd(A))v-=2}
 for(const b of B)if(!b.held)v+=Math.min(b.n,6)*.8;if(!g.rest[3])v+=10;
 if(o.pair)for(const[a,b]of[[1,2],[2,3],[1,3]])if(hs[a]>=0&&hs[b]>=0)v-=o.pair*Math.max(0,gap(hs[a],hs[b])-(o.gap??1));return v}
const key=g=>g.b.join('');const go=(g,m)=>D.play(D.clone(g),m),turn=(g,m)=>{const z=go(g,m);return D.over(z)?z:D.play(z,D.moves(z)[0])};
export function newcomer(g,o,R){let b=[-1e9];for(const m of D.moves(g)){const z=go(g,m);let v=value(z,o);if(R()<(o.miss??.06))for(const[p,n]of D.RISE.mode?[[1,55],[2,55],[3,55]]:[[2,60],[1,38],[3,38]]){const h=at(z,p);if(h>=0&&D.strikers(z,h))v+=n}v+=R()*(o.noise??10)-7*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function careful(g,o,R){const n=o.n??2,W=o.width??7;const deep=(g,n)=>{if(D.over(g)||!n)return value(g,o);let b=-1e9;const L=D.moves(g).map(m=>{const z=turn(g,m);return[value(z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,W);for(const[,z]of L)b=Math.max(b,deep(z,n-1));return b};
 let b=[-1e9];const L=D.moves(g).map(m=>{const z=turn(g,m);return[value(z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,W*2);for(const[,z,m]of L){const v=deep(z,n-1)+R()*(o.noise??2)-6*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function game(level,o,R,max=80,each){const g=D.start(Q,level);o={...o,been:new Map()};const list=[];let n=0,turned=0,fell=0;while(!D.over(g)&&n<max){const m=(o.play??newcomer)(g,o,R);each?.(g,m);D.play(g,m);list.push(m);n++;const e=D.moves(g)[0];const told=D.march(D.clone(g),[]);for(const t of told){if(t[0]==='up'&&t[2])turned++;if(t[0]==='take'&&t[3]!==2)fell++}D.play(g,e);list.push(e);const k=key(g);o.been.set(k,(o.been.get(k)||0)+1)}return{g,n,list,over:D.over(g),turned,fell}}
export function many(level,o,N,seed=1,max=80){const R=rng(seed),S=[];for(let i=0;i<N;i++)S.push(game(level,o,R,max));const pc=(f,Q=S)=>Q.length?Math.round(100*Q.filter(f).length/Q.length):0,W=S.filter(s=>s.over>0);return{won:pc(s=>s.over>0),open:pc(s=>!s.over),turns:W.length?+(W.reduce((a,s)=>a+s.n,0)/W.length).toFixed(1):0,fell:pc(s=>s.fell),wonFell:pc(s=>s.over>0,S.filter(s=>s.fell)),turned:pc(s=>s.turned),wonTurned:pc(s=>s.over>0,S.filter(s=>s.turned))}}

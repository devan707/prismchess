// Computer players for The Gate, on the game's own rules (engine.js). Not people.
import {Dungeon as D} from '/home/claude/prismchess/src/quests/frame/engine.js';import {DUNGEONS} from '/home/claude/prismchess/src/quests/frame/dungeons.js';
export {D};export const Q=DUNGEONS.find(q=>q.id==='the-gate');
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const gap=(a,b)=>{const W=D.WIDE;return Math.max(Math.abs((a/W|0)-(b/W|0)),Math.abs(a%W-b%W))};
const at=(g,p)=>D.cells.find(s=>g.b[s]===p)??-1;
const color=s=>((s/D.WIDE|0)+s%D.WIDE)%2;const DS=()=>D.cells.filter(s=>D.dist[D.DOOR][s]===1);
export function value(g,o={}){const w=D.over(g);if(w>0)return 1e5-g.tale[1]*30;if(w<0)return -1e5+g.tale[1]*10;const k=o.go??1,B=D.bones(g),hs=[0,at(g,1),at(g,2),at(g,3)],L=DS();let v=0;
 for(const p of[1,2,3]){const h=hs[p];if(D.pulled(g,p)){v+=75;if(h>=0){v+=45;if(D.strikers(g,h))v-=25;const b=B.find(b=>b.s===h);if(b&&!b.who)v+=11;const left=[1,2,3].filter(q=>!D.pulled(g,q)&&hs[q]>=0).map(q=>hs[q]);if(left.length)v-=.8*Math.min(...left.map(q=>gap(q,h)))}continue}
  const c=color(h),far=Math.min(...L.filter(t=>(p!==3||color(t)===c)&&!(g.b[t]&&g.b[t]<=3&&t!==h)).map(t=>gap(t,h)),12);v-=6*far*k;v+=(far===0?14:0)*k;if(D.strikers(g,h))v-=60*(o.care??1);if(B.some(b=>b.s===h&&!b.who))v+=6}
 const alive=hs.slice(1).filter(h=>h>=0),need=[1,2,3].filter(p=>!D.pulled(g,p)).map(p=>hs[p]);for(const s of D.cells)if(g.b[s]>3){v-=7;const q=Math.min(...need.map(h=>gap(s,h)));if(q<=2)v-=5;if(!g.stun[s]&&D.dist[D.DOOR][s]<=3)v-=2}
 for(const b of B)if(!b.held)v+=Math.min(b.n,6)*.8;if(!g.rest[3]&&hs[3]>=0)v+=10;
 if(o.pair)for(const[a,b]of[[1,2],[2,3],[1,3]])if(hs[a]>=0&&hs[b]>=0)v-=o.pair*Math.max(0,gap(hs[a],hs[b])-(o.gap??1));return v}
const key=g=>g.b.join('');const go=(g,m)=>D.play(D.clone(g),m),turn=(g,m)=>{const z=go(g,m);return D.over(z)?z:D.play(z,D.moves(z)[0])};
export function newcomer(g,o,R){let b=[-1e9];for(const m of D.moves(g)){const z=go(g,m);let v=value(z,o);if(R()<(o.miss??.06))for(const[p,n]of [1,2,3].map(p=>[p,D.pulled(g,p)?25:55])){const h=at(z,p);if(h>=0&&D.strikers(z,h))v+=n}v+=R()*(o.noise??10)-7*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function careful(g,o,R){const n=o.n??2,W=o.width??7;const deep=(g,n)=>{if(D.over(g)||!n)return value(g,o);let b=-1e9;const L=D.moves(g).map(m=>{const z=turn(g,m);return[value(z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,W);for(const[,z]of L)b=Math.max(b,deep(z,n-1));return b};
 let b=[-1e9];const L=D.moves(g).map(m=>{const z=turn(g,m);return[value(z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,W*2);for(const[,z,m]of L){const v=deep(z,n-1)+R()*(o.noise??2)-6*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function game(level,o,R,max=80,each){const g=D.start(Q,level);o={...o,been:new Map()};const list=[];let n=0,turned=0,fell=0;while(!D.over(g)&&n<max){const m=(o.play??newcomer)(g,o,R);each?.(g,m);D.play(g,m);list.push(m);n++;const e=D.moves(g)[0];const told=D.march(D.clone(g),[]);for(const t of told){if(t[0]==='up'&&t[2])turned++;if(t[0]==='take')fell++}D.play(g,e);list.push(e);const k=key(g);o.been.set(k,(o.been.get(k)||0)+1)}return{g,n,list,over:D.over(g),turned,fell}}
export function many(level,o,N,seed=1,max=80){const R=rng(seed),S=[];for(let i=0;i<N;i++)S.push(game(level,o,R,max));const pc=(f,Q=S)=>Q.length?Math.round(100*Q.filter(f).length/Q.length):0,W=S.filter(s=>s.over>0);return{won:pc(s=>s.over>0),open:pc(s=>!s.over),turns:W.length?+(W.reduce((a,s)=>a+s.n,0)/W.length).toFixed(1):0,fell:pc(s=>s.fell),wonFell:pc(s=>s.over>0,S.filter(s=>s.fell)),turned:pc(s=>s.turned),wonTurned:pc(s=>s.over>0,S.filter(s=>s.turned))}}

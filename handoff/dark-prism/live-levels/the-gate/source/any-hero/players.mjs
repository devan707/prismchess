// Computer players for The Gate, on the game's own rules (engine.js). Not people.
import {Dungeon as D} from './engine.js';import {DUNGEONS} from '/home/claude/prismchess/src/quests/frame/dungeons.js';
export {D};export const Q=DUNGEONS.find(q=>q.id==='the-gate');
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const gap=(a,b)=>{const W=D.WIDE;return Math.max(Math.abs((a/W|0)-(b/W|0)),Math.abs(a%W-b%W))};
const at=(g,p)=>D.cells.find(s=>g.b[s]===p)??-1;
export function value(g,o={}){const w=D.over(g);if(w>0)return 1e5-g.tale[1]*30;if(w<0)return -1e5+g.tale[1]*10;const A=at(g,2),dd=s=>D.dist[D.DOOR][s],k=o.go??1,B=D.bones(g);const near=Math.min(...(o.by??[1,2,3]).map(p=>at(g,p)).filter(h=>h>=0).map(dd),30);let v=-9*near*k+(near===1?22:0)*k+30*g.tale[0]*k;
 if(D.strikers(g,A))v-=60;const hs=[0,at(g,1),A,at(g,3)];
 for(const i of[1,3]){const h=hs[i];if(h>=0){v+=70;if(D.strikers(g,h))v-=38;v-=.8*gap(h,A)+.7*dd(h);if(B.some(b=>b.s===h))v+=9}else if(B.some(b=>b.who===i))v-=5}
 for(const s of D.cells)if(g.b[s]>3){v-=7;if(gap(s,A)<=2)v-=5;if(!g.stun[s]&&dd(s)<=dd(A))v-=2}
 for(const b of B)if(!b.held)v+=Math.min(b.n,6)*.8;if(!g.rest[3])v+=10;
 if(o.pair)for(const[a,b]of[[1,2],[2,3],[1,3]])if(hs[a]>=0&&hs[b]>=0)v-=o.pair*Math.max(0,gap(hs[a],hs[b])-(o.gap??1));return v}
const key=g=>g.b.join('');const go=(g,m)=>D.play(D.clone(g),m),turn=(g,m)=>{const z=go(g,m);return D.over(z)?z:D.play(z,D.moves(z)[0])};
export function newcomer(g,o,R){let b=[-1e9];for(const m of D.moves(g)){const z=go(g,m);let v=value(z,o);if(R()<(o.miss??.06))for(const[p,n]of[[2,60],[1,38],[3,38]]){const h=at(z,p);if(h>=0&&D.strikers(z,h))v+=n}v+=R()*(o.noise??10)-7*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function careful(g,o,R){const n=o.n??2,W=o.width??7;const deep=(g,n)=>{if(D.over(g)||!n)return value(g,o);let b=-1e9;const L=D.moves(g).map(m=>{const z=turn(g,m);return[value(z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,W);for(const[,z]of L)b=Math.max(b,deep(z,n-1));return b};
 let b=[-1e9];const L=D.moves(g).map(m=>{const z=turn(g,m);return[value(z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,W*2);for(const[,z,m]of L){const v=deep(z,n-1)+R()*(o.noise??2)-6*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function game(level,o,R,max=80,each){const g=D.start(Q,level);o={...o,been:new Map()};const list=[];let n=0,turned=0,fell=0;while(!D.over(g)&&n<max){const m=(o.play??newcomer)(g,o,R);each?.(g,m);D.play(g,m);list.push(m);n++;const e=D.moves(g)[0];const told=D.march(D.clone(g),[]);for(const t of told){if(t[0]==='up'&&t[2])turned++;if(t[0]==='take'&&t[3]!==2)fell++}D.play(g,e);list.push(e);const k=key(g);o.been.set(k,(o.been.get(k)||0)+1)}return{g,n,list,over:D.over(g),turned,fell}}
export function many(level,o,N,seed=1,max=80){const R=rng(seed),S=[];for(let i=0;i<N;i++)S.push(game(level,o,R,max));const pc=(f,Q=S)=>Q.length?Math.round(100*Q.filter(f).length/Q.length):0,W=S.filter(s=>s.over>0);return{won:pc(s=>s.over>0),open:pc(s=>!s.over),turns:W.length?+(W.reduce((a,s)=>a+s.n,0)/W.length).toFixed(1):0,fell:pc(s=>s.fell),wonFell:pc(s=>s.over>0,S.filter(s=>s.fell)),turned:pc(s=>s.turned),wonTurned:pc(s=>s.over>0,S.filter(s=>s.turned))}}

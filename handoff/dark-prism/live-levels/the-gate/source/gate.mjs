// The Gate: "they won't stay down". Rough copy for practice games only, not the game's code.
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// D gate  # rock  s soldier who comes for you  g soldier who stays near the gate  W A Z heroes
export const MAPS={
 easy:["####D####",".........","...g.g...",".#.....#.","....s....","..s...s..",".........",".#..#..#.",".........","...WAZ...","........."],
 medium:["####D####",".........","...ggg...",".#.....#.","..s...s..","....s....",".........",".#..#..#.","s........","...WAZ...","........."],
 wall:["####D####","...g.g...","..g...g..",".#.....#.","...s.s...","s...#...s",".........",".#..#..#.",".........","...WAZ...","........."],
 long:["####D####","...g.g...","..#g.g#..",".........",".s..#..s.","....s....","..#...#..","s.......s",".........",".#..#..#.",".........","...WAZ...","........."],
 long2:["####D####","....g....","..#g.g#..",".........",".s..#..s.","....s....","..#...#..",".........",".........",".#..#..#.",".........","...WAZ...","........."],
 // posts: the two beside the doorstep never leave (leash 0 with `post`)
 door:["####D####","##.....##","..g...g..",".#.....#.","..s...s..","....s....",".........",".#..#..#.",".........","...WAZ...","........."],
 door2:["####D####","##g...g##","....g....",".#.....#.","..s...s..","....s....",".........",".#..#..#.","s.......s","...WAZ...","........."],
 hard:["####D####","....g....","..g...g..",".#..s..#.",".s.....s.","...s.s...",".........",".#..#..#.",".........","...WAZ...","........."],
};
const DIR=[[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1]];
export const BASE={down:5,less:1,min:1,movers:1,slip:.1,keepOwn:true,heroDown:5,burst:4,burstTurns:2,recharge:10,leash:2,heroesRise:true,grip:0,open:0,every:0,cap:9,hold:true,wait:true,smart:1};
export function board(map,k={}){map=MAPS[map]??map;const R=map.length,C=map[0].length,N=R*C,ch=[...map.join('')],K={...BASE,...k};
 const near=Array.from({length:N},(_,s)=>{const r=s/C|0,c=s%C;return DIR.map(([a,b])=>r+a>=0&&r+a<R&&c+b>=0&&c+b<C?(r+a)*C+c+b:-1)});
 const solid=ch.map(x=>x==='#'),D=ch.indexOf('D');const B={K,map,R,C,N,near,solid,D,ch};
 B.dist=(a,b)=>Math.max(Math.abs((a/C|0)-(b/C|0)),Math.abs(a%C-b%C));
 const f=new Int16Array(N).fill(99),q=[D];f[D]=0;for(let i=0;i<q.length;i++)for(const t of near[q[i]])if(t>=0&&!solid[t]&&f[t]===99){f[t]=f[q[i]]+1;q.push(t)}B.toD=f;
 B.door=near[D].filter(t=>t>=0&&!solid[t]);return B}
export function start(B){const g={h:[0,-1,-1,-1],face:0,en:[],bones:[],burst:0,gate:0,turn:1,over:0,falls:0,turned:0,lost:0};
 B.ch.forEach((x,s)=>{if(x==='W')g.h[1]=s;if(x==='A')g.h[2]=s;if(x==='Z')g.h[3]=s;if(x==='s'||x==='g')g.en.push({p:s,k:0,home:x==='g'?s:-1,stun:0,f:0,id:g.en.length})});return g}
// for one test: the Warrior already lies on the field, his bones about to get up
export function fallen(B,g){const s=g.h[1];g.h[1]=-1;g.bones.push({p:s-3*B.C,k:B.K.keepOwn?1:0,home:-1,f:1,hero:1,id:-1,n:B.K.heroDown});g.lost=1;return g}
export const clone=g=>({...g,h:g.h.slice(),en:g.en.map(x=>({...x})),bones:g.bones.map(x=>({...x}))});
const heroAt=(g,s)=>g.h[1]===s?1:g.h[2]===s?2:g.h[3]===s?3:0,enAt=(g,s)=>{for(let i=0;i<g.en.length;i++)if(g.en[i].p===s)return i;return -1};
export const holding=(g,s)=>g.bones.some(b=>b.p===s);
const okH=(B,g,s,i)=>s>=0&&!B.solid[s]&&!heroAt(g,s)&&(s!==B.D||i===2&&!B.K.open);
export const step=(B,s)=>B.door.includes(s);
export function moves(B,g){const L=B.K.wait?[{k:'wait'}]:[];
 let s=g.h[1];if(s>=0){const seen=new Set(),nb=B.near[s];for(const t of nb)if(okH(B,g,t,1)){L.push({k:'go',i:1,t,mid:-1});const cap=enAt(g,t)>=0;for(const u of B.near[t])if(u!==s&&okH(B,g,u,1)){const x=nb.includes(u);if(!cap&&(x||seen.has(u)))continue;if(!cap)seen.add(u);L.push({k:'go',i:1,t:u,mid:t})}}}
 s=g.h[2];if(s>=0){for(let d=0;d<8;d++){const t=B.near[s][d];if(okH(B,g,t,2))L.push({k:'go',i:2,t,mid:-1});if(!(d&1)){const u=t>=0?B.near[t][d]:-1;if(okH(B,g,u,2)&&enAt(g,u)<0)L.push({k:'go',i:2,t:u,mid:-1})}else{let t2=s;for(let n=1;n<=3;n++){t2=B.near[t2][d];if(t2<0||B.solid[t2])break;if(n>1&&enAt(g,t2)>=0)L.push({k:'shoot',i:2,t:t2})}}}}
 s=g.h[3];if(s>=0){for(let d=0;d<8;d++){let t=s;for(let n=1;n<11;n++){t=B.near[t][d];if(t<0||B.solid[t])break;if((d&1)||n%2===0){if(!okH(B,g,t,3))break;L.push({k:'go',i:3,t,mid:-1});if(enAt(g,t)>=0)break}}}
  if(!g.burst&&g.en.some(x=>B.dist(x.p,s)<=B.K.burst))L.push({k:'burst',i:3})}
 return L}
function drop(B,g,k){const x=g.en[k];g.en.splice(k,1);g.falls++;const f=x.f+1;g.bones.push({p:x.p,k:x.k,home:x.home,f,id:x.id,n:Math.max(B.K.min,B.K.down-B.K.less*(f-1))+1})}
export function play(B,g,m){if(m.k==='shoot'){drop(B,g,enAt(g,m.t))}
 else if(m.k==='burst'){for(const x of g.en)if(B.dist(x.p,g.h[3])<=B.K.burst)x.stun=B.K.burstTurns;g.burst=B.K.recharge+1;if(B.K.burstBones)for(const b of g.bones)if(B.dist(b.p,g.h[3])<=B.K.burst)b.n+=B.K.burstTurns}
 else if(m.k==='go'){let s=g.h[m.i];if(m.mid>=0){const k=enAt(g,m.mid);if(k>=0)drop(B,g,k);s=m.mid}const k=enAt(g,m.t);if(k>=0)drop(B,g,k);if(m.i===1)g.face=B.near[s].indexOf(m.t);g.h[m.i]=m.t;if(m.i===2&&m.t===B.D)g.over=1}
 return g}
// does the Warrior's shield stop an attack that arrives from square `from`?
const shield=(B,g,from)=>{const s=g.h[1],C=B.C,a=Math.sign((from/C|0)-(s/C|0)),b=Math.sign(from%C-s%C),d=DIR.findIndex(x=>x[0]===a&&x[1]===b),q=Math.abs(d-g.face);return Math.min(q,8-q)<=1};
const okE=(B,g,t)=>t>=0&&!B.solid[t]&&t!==B.D&&enAt(g,t)<0;
export function enMoves(B,g,x,capsOnly){const L=[],s=x.p,add=(t,from,hop)=>{if(!okE(B,g,t))return false;const i=heroAt(g,t);if(i){if(i===1&&shield(B,g,from))return false;L.push({t,i});return false}if(!capsOnly&&(x.home<0||B.dist(t,x.home)<=B.K.leash))L.push({t,i:0});return true};
 if(x.k===0){for(let d=0;d<8;d++){const t=B.near[s][d];if(!okE(B,g,t))continue;const i=heroAt(g,t);if(d&1){if(i)add(t,s)}else if(!i)add(t,s)}}
 else if(x.k===1){for(const t of B.near[s])if(add(t,s))for(const u of B.near[t])if(u!==s)add(u,t)}
 else{for(let d=0;d<8;d++){let t=s,p=s;for(let n=1;n<11;n++){p=t;t=B.near[t][d];if(t<0||B.solid[t])break;if((d&1)||n%2===0)if(!add(t,p))break}}}
 return L}
function hit(B,g,k,m){const x=g.en[k];if(m.i){const i=m.i;g.lost++;if(i===2){g.over=-1;x.p=m.t;return}g.h[i]=-1;if(B.K.heroesRise)g.bones.push({p:m.t,k:B.K.keepOwn?i:0,home:-1,f:1,hero:i,id:-i,n:B.K.heroDown+1})}x.p=m.t}
export function threats(B,g){const T=[0,0,0,0];for(const x of g.en)if(!x.stun)for(const m of enMoves(B,g,x,true))T[m.i]++;return T}
function likes(B,g){// how good a position is for the soldiers, before your next move
 let v=0;const A=g.h[2],close=B.toD[A];const T=threats(B,g);v+=T[2]?34+6*T[2]:0;for(const i of[1,3])if(T[i])v+=16+(holding(g,g.h[i])?10:0);
 for(const x of g.en){if(x.home<0)v-=2.4*B.dist(x.p,A);else v-=.8*B.dist(x.p,A)+.6*B.toD[x.p];if(holding(g,x.p))v-=6;
  if(x.k===0)for(let d=1;d<8;d+=2){const t=B.near[x.p][d];if(t>=0&&!B.solid[t]){if(B.toD[t]<=close&&B.dist(t,A)<=2)v+=5;if(B.door.includes(t)&&close<=5)v+=4}}}
 return v}
// smart 2: the soldiers also think of your best answer
function looks(B,g){let b=-1e9;for(const m of moves(B,g)){const z=play(B,clone(g),m);const v=value(B,z);if(v>b)b=v}return .5*likes(B,g)-b}
export function enemy(B,g,R0,slip=B.K.slip){if(g.over)return g;if(g.burst)g.burst--;
 for(let n=0;n<B.K.movers;n++){const L=[];g.en.forEach((x,k)=>{if(x.stun||x.moved)return;for(const m of enMoves(B,g,x))L.push([m.i===2?1e6:m.i?300:0,k,m])});if(!L.length)break;
  let pick;if(slip&&R0&&R0()<slip)pick=L[R0()*L.length|0];else{let b=-1e9;const base=B.K.movers>1?0:0;for(const q of L){let v=q[0];if(v<1e5){const x=g.en[q[1]],p=x.p;if(!q[2].i){x.p=q[2].t;v+=B.K.smart>1?looks(B,g):likes(B,g);x.p=p}}if(R0)v+=R0()*3;if(v>b){b=v;pick=q}}}
  const x=g.en[pick[1]];x.moved=1;hit(B,g,pick[1],pick[2]);if(g.over)return g}
 for(const x of g.en){if(x.stun)x.stun--;delete x.moved}
 const up=[];for(const b of g.bones){const held=B.K.hold&&heroAt(g,b.p);if(!held&&b.n>0)b.n--;
  // grip: bones under a hero stir too. After `grip` turns the soldier is up and the hero is pushed off, onto a square beside him
  if(held&&B.K.grip){b.held=(b.held||0)+1;if(b.held>B.K.grip){const i=heroAt(g,b.p),t=B.near[b.p].filter(t=>t>=0&&!B.solid[t]&&t!==B.D&&enAt(g,t)<0&&!heroAt(g,t)).sort((x,y)=>B.toD[y]-B.toD[x])[0];if(t!==undefined){g.h[i]=t;b.n=0;b.held=0;g.pushed=(g.pushed||0)+1}}}else if(!held)b.held=0;
  if(b.n<=0&&!heroAt(g,b.p)&&enAt(g,b.p)<0&&!up.some(u=>u.p===b.p))up.push(b)}
 for(const b of up){if(B.K.down>=90&&!b.hero){continue}g.bones.splice(g.bones.indexOf(b),1);g.en.push({p:b.p,k:b.k,home:b.home,stun:0,f:b.f,id:b.id});if(b.hero){g.turned++;b.hero=0}}
 if(B.K.open&&step(B,g.h[2])&&++g.gate>=B.K.open)g.over=1;
 if(B.K.every&&g.turn%B.K.every===0&&g.en.length+g.bones.length<B.K.cap){const at=[];for(let s=0;s<B.N;s++)if(!B.solid[s]&&s!==B.D&&(s%B.C===0||s%B.C===B.C-1)&&enAt(g,s)<0&&!heroAt(g,s)&&[1,2,3].every(i=>g.h[i]<0||B.dist(s,g.h[i])>=3))at.push(s);if(at.length)g.en.push({p:at[(g.turn*7)%at.length],k:0,home:-1,stun:0,f:0,id:100+g.turn})}
 g.turn++;return g}
// ---- players ----
export function value(B,g,o={}){if(g.over>0)return 1e5-g.turn*30;if(g.over<0)return -1e5+g.turn*10;const A=g.h[2],T=threats(B,g);let v=-9*B.toD[A]*(o.go??1);if(B.K.open){v+=(step(B,A)?22:0)*(o.go??1)+30*g.gate*(o.go??1)}
 if(T[2])v-=60;for(const i of[1,3])if(g.h[i]>=0){v+=70;if(T[i])v-=38;v-=.8*B.dist(g.h[i],A);v-=.7*B.toD[g.h[i]];if(holding(g,g.h[i]))v+=9}else if(g.bones.some(b=>b.id===-i))v-=5;
 for(const x of g.en){v-=x.k?22:7;const q=B.dist(x.p,A);if(q<=2)v-=5;if(!x.stun&&B.toD[x.p]<=B.toD[A])v-=2}
 for(const b of g.bones)if(!heroAt(g,b.p))v+=Math.min(b.n,6)*.8;if(!g.burst)v+=10;
 if(o.pair){for(const[a,b]of[[1,2],[2,3],[1,3]])if(g.h[a]>=0&&g.h[b]>=0)v-=o.pair*Math.max(0,B.dist(g.h[a],g.h[b])-(o.gap??1))}return v}
const key=g=>g.h.join()+'|'+g.en.map(x=>x.p).sort().join();
// newcomer: sees what can be taken right now (the red squares), plans nothing, misses something now and then
export function newcomer(B,g,o,R0){let b=[-1e9];for(const m of moves(B,g)){const z=play(B,clone(g),m);let v=z.over?1e5:value(B,z,o);if(!z.over&&R0()<(o.miss??.06)){const T=threats(B,z);v+=(T[2]?60:0)+(T[1]?38:0)+(T[3]?38:0)}v+=R0()*(o.noise??10)-7*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
// careful: works out what the soldiers answer, n turns deep
export function careful(B,g,o,R0){const n=o.n??2,W=o.width??7;const turn=(g,m)=>enemy(B,play(B,clone(g),m),null,0);
 const go=(g,n)=>{if(g.over||!n)return value(B,g,o);let b=-1e9;const L=moves(B,g).map(m=>{const z=turn(g,m);return[value(B,z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,W);for(const[,z]of L)b=Math.max(b,go(z,n-1));return b};
 let b=[-1e9];const L=moves(B,g).map(m=>{const z=turn(g,m);return[value(B,z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,W*2);for(const[,z,m]of L){const v=go(z,n-1)+R0()*(o.noise??2)-6*(o.been.get(key(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function game(B,o,R0,max=80,each){const g=o.fallen?fallen(B,start(B)):start(B);o={...o,been:new Map()};const P=o.play??newcomer;let n=0,held=0,apart=0,trio=0;const tl=[];
 while(!g.over&&n<max){const m=P(B,g,o,R0);each?.(g,m);play(B,g,m);enemy(B,g,R0);n++;const hs=[1,2,3].filter(i=>g.h[i]>=0);if(hs.some(i=>holding(g,g.h[i])))held++;if(hs.length>1){trio++;let q=0;for(const a of hs)for(const b of hs)q=Math.max(q,B.dist(g.h[a],g.h[b]));if(q>2)apart++}const k=key(g);o.been.set(k,(o.been.get(k)||0)+1)}each?.(g);
 const end=g.over>0?{gap:Math.min(...[1,3].filter(i=>g.h[i]>=0).map(i=>B.dist(g.h[i],B.D)),99),h:[1,3].filter(i=>g.h[i]>=0&&holding(g,g.h[i])).length,left:[1,3].filter(i=>g.h[i]>=0).length,soon:Math.min(99,...g.bones.filter(b=>!heroAt(g,b.p)).map(b=>b.n)),bones:g.bones.length}:null;
 return{g,n,over:g.over,held,apart,trio,end}}
export function many(B,o,N,seed=1,max=80){const R0=rng(seed),S=[];for(let i=0;i<N;i++)S.push(game(B,o,R0,max));const pc=(f,Q=S)=>Q.length?Math.round(100*Q.filter(f).length/Q.length):0,av=(f,Q=S)=>Q.length?+(Q.reduce((a,s)=>a+f(s),0)/Q.length).toFixed(1):'-';const W=S.filter(s=>s.over>0),T=S.filter(s=>s.g.turned>0),F=S.filter(s=>s.g.lost-(s.over<0?1:0)>0);
 return{won:pc(s=>s.over>0),lost:pc(s=>s.over<0),open:pc(s=>!s.over),turns:av(s=>s.n,W),downs:av(s=>s.g.falls),heroFell:F.length/N*100|0,wonAfterFell:pc(s=>s.over>0,F),turned:T.length/N*100|0,wonAfterTurn:pc(s=>s.over>0,T),wonNoFall:pc(s=>s.over>0,S.filter(s=>!F.includes(s))),holdTurns:Math.round(100*av(s=>s.held/s.n)),apart:Math.round(100*av(s=>s.trio?s.apart/s.trio:0)),endHold:av(s=>s.end.h,W),endAlone:pc(s=>s.end.gap>2,W),endLeft:av(s=>s.end.left,W),tight:pc(s=>s.end.soon<=2,W)}}

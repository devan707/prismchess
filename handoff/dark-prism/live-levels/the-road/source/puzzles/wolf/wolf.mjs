// Practice games on paper for the fight with the werewolf at the bridge. Heroes move as in The Road without torches, one move a turn for the team.
export const MAP=["    D  ","~~~~=~~","~~~~=~~","~~~~=~~",".......","..R....","......T","T......",".......","......."];
const W=7,H=MAP.length,N=W*H;const open=[];for(let i=0;i<N;i++){const c=MAP[i/7|0][i%7];open.push(c==='.'||c==='='||c==='D')}
const DOOR=4,BR=new Set([11,18,25]),R=s=>s/7|0,C=s=>s%7,gap=(a,b)=>Math.max(Math.abs(R(a)-R(b)),Math.abs(C(a)-C(b)));
const DR=[-1,-1,0,1,1,1,0,-1],DC=[0,1,1,1,0,-1,-1,-1];
const near=[],air=[];for(let i=0;i<N;i++){near.push(DR.map((y,d)=>{const r=R(i)+y,c=C(i)+DC[d];return open[i]&&r>=0&&r<H&&c>=0&&c<W&&open[r*7+c]?r*7+c:-1}));air.push(DR.map((y,d)=>{const r=R(i)+y,c=C(i)+DC[d];return r>=1&&r<H&&c>=0&&c<W&&!'RT'.includes(MAP[r][c])?r*7+c:-1}))}
const KN=[];for(let i=0;i<N;i++)KN.push([[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].map(([a,b])=>[R(i)+a,C(i)+b]).filter(([r,c])=>r>=1&&r<H&&c>=0&&c<W&&open[r*7+c]).map(([r,c])=>r*7+c));
const dist=[];for(let i=0;i<N;i++){const D=new Uint8Array(N).fill(30);dist.push(D);if(!open[i])continue;D[i]=0;const q=[i];for(let k=0;k<q.length;k++)for(const t of near[q[k]])if(t>=0&&D[t]===30){D[t]=D[q[k]]+1;q.push(t)}}
// state: h [warrior, archer, wizard] squares (-1 out), f his facing, w wolf, st his stun, hits, rest, p hounds [square, low, stun], t
export const start=o=>{for(const s of o.at??[44,45,32])if(!open[s])throw Error("bad start "+s);return st0(o)};
const st0=o=>({h:o.at??[44,45,32],f:0,w:o.wolf??25,st:o.first??0,hits:0,rest:o.rest??6,low:0,p:(o.hounds??[]).map(s=>[s,0,0]),t:0,over:0});
export const clone=g=>({...g,h:[...g.h],p:g.p.map(x=>[...x])});
const occ=(g,s)=>g.h.includes(s)?1:s===g.w?3:g.p.some(x=>x[0]===s)?2:0;
const cone=(g,s)=>{const h=g.h[0];let a=Math.abs(Math.atan2(C(s)-C(h),R(h)-R(s))-Math.atan2(DC[g.f],-DR[g.f]));if(a>Math.PI)a=2*Math.PI-a;return a<=Math.PI/4+.01};
export const hittable=(g,o)=>o.mode===1&&g.st>0||o.mode===4&&BR.has(g.w);
export function moves(g,o){const L=[];const can=(s,t,war)=>{if(t<0)return 0;if(t===DOOR)return o.mode===3||o.mode===2&&!war?1:0;const x=occ(g,t);return !x?1:x===2?2:x===3&&hittable(g,o)?2:0};
 const [w,a,z]=g.h;const last=h=>o.mode===3&&h===2&&(g.h[0]>=0||g.h[1]>=0);
 if(w>=0){const seen=new Set();for(let d=0;d<8;d++){const t=near[w][d],x=can(w,t,1);if(!x)continue;L.push(['W',t,d,x===2?[t]:[]]);if(t===DOOR)continue;for(let e=0;e<8;e++){const u=near[t][e];if(u<0)continue;const y=u===w?1:can(t,u,1);if(!y)continue;const k=u+'/'+e;if(x===1&&y===1&&seen.has(k))continue;seen.add(k);L.push(['W',u,e,[...(x===2?[t]:[]),...(y===2?[u]:[])]])}}}
 if(a>=0)for(let d=0;d<8;d++){const t=near[a][d],x=can(a,t);if(x)L.push(['A',t,d,x===2?[t]:[]]);if(d&1){let u=air[a][d];for(let i=2;u>=0&&i<=3;i++){u=air[u][d];if(u>=0&&open[u]&&can(a,u)===2)L.push(['S',u,d,[u]])}}else if(t>=0){const u=near[t][d];if(u>=0&&can(a,u)===1)L.push(['A',u,d,[]])}}
 if(z>=0){for(let d=0;d<8;d++)for(let t=z;;){t=near[t][d];if(t<0)break;if(!(d&1)){t=near[t][d];if(t<0)break}const x=can(z,t);if(x&&!(t===DOOR&&last(2)))L.push(['Z',t,d,x===2?[t]:[]]);if(x!==1)break}
  for(let d=0;d<8;d+=2){const t=near[z][d];if(t<0||!(BR.has(t)||t===DOOR)||t===DOOR&&last(2))continue;const x=can(z,t);if(x)L.push(['Z',t,d,x===2?[t]:[]])}
  if(!g.rest&&(gap(z,g.w)<=4||g.p.some(x=>gap(z,x[0])<=4)))L.push(['B',z,0,[]])}
 L.push(['-',-1,0,[]]);return L}
export function hero(g,m,o){const [k,t,d,took]=m;g.t++;for(const s of took){if(s===g.w){g.hits++;g.st=0;if(g.hits>=(o.hits??2)){g.over=1;return g}
   // thrown back, he howls: hounds come
   const far=[...Array(N).keys()].filter(s=>open[s]&&R(s)>=4&&!occ(g,s)).sort((a,b)=>Math.min(...g.h.map(h=>gap(h,b)))-Math.min(...g.h.map(h=>gap(h,a)))||a-b);g.w=far[0];for(let i=0;i<(o.howl??2);i++)enter(g,o)}
  else g.p=g.p.filter(x=>x[0]!==s)}
 if(k==='W'){g.h[0]=t===DOOR?-1:t;g.f=d}else if(k==='A')g.h[1]=t===DOOR?-1:t;else if(k==='Z')g.h[2]=t===DOOR?-1:t;else if(k==='B'){if(gap(g.h[2],g.w)<=4)g.st=2;for(const x of g.p)if(gap(g.h[2],x[0])<=4)x[2]=2;g.rest=(o.recharge??6)+1}
 if(g.h.every(x=>x<0))g.over=1;return g}
function enter(g,o){const c=[1,5,3,0,6,2,4].map(c=>(H-1)*7+c).find(s=>open[s]&&!occ(g,s));if(c!==undefined&&g.p.length<(o.max??4))g.p.push([c,0,0])}
export const danger=(g,s,i)=>g.st===0&&KN[g.w].includes(s);
export function enemy(g,o){if(g.rest)g.rest--;const H3=()=>g.h.map((s,i)=>[s,i]).filter(x=>x[0]>=0);
 if(g.st>0){g.st--;g.low=0}else if(o.slow&&!g.low)g.low=1;else{g.low=0;const hit=H3().filter(x=>KN[g.w].includes(x[0]));const open1=hit.filter(x=>!(x[1]===0&&cone(g,g.w)));
  if(open1.length){g.over=-1;g.by='wolf';return g}
  if(hit.length){if((o.mode===2||o.mode===4)&&BR.has(g.h[0])){g.hits++;if(g.hits>=(o.hits??1)){g.over=1;return g}const far=[...Array(N).keys()].filter(s=>open[s]&&R(s)>=4&&!occ(g,s)).sort((a,b)=>Math.min(...g.h.map(h=>h<0?99:gap(h,b)))-Math.min(...g.h.map(h=>h<0?99:gap(h,a)))||a-b);g.w=far[0];for(let i=0;i<(o.howl??2);i++)enter(g,o)}else g.st=2}
  else{let b=null,v=1e9;for(const t of KN[g.w]){if(occ(g,t))continue;const th=H3().filter(x=>KN[t].includes(x[0])).length,q=Math.min(...H3().map(x=>gap(x[0],t)));const x=(o.fork?-10*th:th?-10:0)+q+t*.001;if(x<v){v=x;b=t}}if(b!==null)g.w=b}}
 for(const x of g.p){if(g.over)break;if(x[2]){x[2]--;x[1]=0;continue}const T=H3().sort((a,b)=>gap(a[0],x[0])-gap(b[0],x[0]));if(!T.length)break;
  const jump=T.filter(q=>gap(q[0],x[0])<=1||gap(q[0],x[0])<=2&&near[x[0]].some(t=>t>=0&&t!==DOOR&&!occ(g,t)&&gap(t,q[0])<=1));
  if(x[1]&&jump.length){const free=jump.filter(q=>!(q[1]===0&&cone(g,x[0])));if(free.length){g.over=-1;g.by='hound';return g}x[2]=2;x[1]=0;continue}
  if(jump.length){x[1]=1;continue}x[1]=0;const to=near[x[0]].filter(t=>t>=0&&t!==DOOR&&!occ(g,t)).sort((a,b)=>dist[T[0][0]][a]-dist[T[0][0]][b])[0];if(to!==undefined&&dist[T[0][0]][to]<dist[T[0][0]][x[0]]){x[0]=to}
 }
 if(!g.over&&o.every&&g.t>=(o.from??1)&&(g.t-(o.from??1))%o.every===0)enter(g,o);return g}
export const turn=(g,m,o)=>{const z=hero(clone(g),m,o);return z.over?z:enemy(z,o)};
export const show=g=>{let s='';for(let r=0;r<H;r++){for(let c=0;c<7;c++){const i=r*7+c,k=g.h.indexOf(i),p=g.p.find(x=>x[0]===i);s+=k>=0?'WAZ'[k]:i===g.w&&g.hits<9?(g.st?'v':'V'):p?(p[1]?'H':'h'):MAP[r][c]}s+='\n'}return s};
const near1=(g,s)=>Math.min(...KN[s].map(t=>dist[t]?.[g.w]??30));
export function value(g,o){if(g.over>0)return 1e5-g.t*20;if(g.over<0)return -1e5+g.t*5;let v=300*g.hits;const [w,a,z]=g.h;
 v-=3*g.p.length;for(const x of g.p)for(const h of g.h)if(h>=0&&gap(h,x[0])<=2)v-=x[1]?6:3;
 if(!g.st)v-=(o.slow&&!g.low?[0,4,30,140]:[0,30,140,300])[g.h.filter((h,i)=>h>=0&&KN[g.w].includes(h)&&!(i===0&&cone(g,g.w))).length];
 if(o.mode===1){if(g.st>0){v+=25;v-=4*Math.min((w>=0?Math.ceil(dist[w][g.w]/2):9),dist[a][g.w])}else{v-=2*Math.abs(gap(w,g.w)-2);if(!g.rest)v+=15}}
 if(o.mode===4){v+=BR.has(g.w)?15:0;v-=2*Math.min(...[[5,2],[5,6],[6,1],[6,6]].map(([r,c])=>open[r*7+c]?dist[a][r*7+c]:30))}
 if(o.mode===2){const n=[a,z].filter(h=>h<0).length;for(const h of [a,z])v+=h<0?60:-6*dist[DOOR][h];if(BR.has(w)&&n<2)v-=40;v-=(n===2?8:2)*Math.min(dist[w][18],dist[w][25]);if(n===2&&w===18&&g.f>=3&&g.f<=5)v+=40}
 if(o.mode===3){for(const h of [w,a])v+=h<0?60:-6*dist[DOOR][h];if(w<0&&a<0)v+=z<0?60:-6*dist[DOOR][z];else{v-=2*Math.abs(dist[DOOR][z]-5);if(BR.has(z))v-=40}}return v}
export const rng=s=>()=>{s=Math.imul(s^s>>>15,2246822519)+0x6D2B79F5|0;return((s^s>>>13)>>>0)/4294967296};
// b: {depth, wide, noise, slip, see}
export function pick(g,o,b,R){const L=moves(g,o);if(R()<b.slip)return L[R()*L.length|0];
 const go=(g,n)=>{if(g.over||!n)return value(g,o);let q=-1e9;for(const z of moves(g,o).map(m=>turn(g,m,o)).map(z=>[value(z,o),z]).sort((x,y)=>y[0]-x[0]).slice(0,b.wide))q=Math.max(q,go(z[1],n-1));return q};
 let best=null,v=-1e9;const all=L.map(m=>{const z=turn(g,m,o);let x=value(z,o);if(z.over<0&&R()>b.see)x=value(hero(clone(g),m,o),o);return[x,m,z]}).sort((x,y)=>y[0]-x[0]);
 for(const [x0,m,z] of b.depth?all.slice(0,b.wide*2):all){const x=(b.depth&&!z.over?go(z,b.depth):x0)+R()*b.noise;if(x>v){v=x;best=m}}return best}
export const BOTS={beginner:{depth:0,wide:0,noise:14,slip:.1,see:.8},usual:{depth:0,wide:0,noise:6,slip:.04,see:.93},careful:{depth:2,wide:6,noise:3,slip:0,see:1}};
export function play(o,b,R,max=60){let g=start(o);while(!g.over&&g.t<max)g=turn(g,pick(g,o,b,R),o);return g}
// shortest win: beam
export function solve(o,cap=20000,max=30){let L=new Map([['0',{g:start(o),p:null,m:null}]]);for(let t=1;t<=max;t++){const nx=new Map();for(const x of L.values())for(const m of moves(x.g,o)){const z=turn(x.g,m,o);if(z.over>0){const l=[z];const ms=[m];let y=x;while(y){l.unshift(y.g);if(y.m)ms.unshift(y.m);y=y.p}return{t,l,ms}}if(z.over)continue;const k=[z.h,z.f,z.w,z.st,z.hits,z.rest,z.low,z.p.map(q=>q.join('.')).sort()].join();if(!nx.has(k))nx.set(k,{g:z,p:x,m})}
  L=nx;if(L.size>cap)L=new Map([...L.entries()].map(e=>[value(e[1].g,o)+Math.random()*(o.rnd??25),e]).sort((a,b)=>b[0]-a[0]).slice(0,cap).map(x=>x[1]));if(!L.size)return null}return null}
if(process.argv[1].endsWith('wolf.mjs')){const o=JSON.parse(process.argv[2]),n=+(process.argv[3]??200);const s=o.nos?null:solve(o,+(process.argv[5]??6000),o.len??30);let out=JSON.stringify(o)+' shortest '+(s?.t??'none');
 for(const k in BOTS){const R=rng(5);const ac=[0,0,0,0];let w=0,t=0,wolf=0,hd=0,N=k==='careful'?Math.min(n,30):n;for(let i=0;i<N;i++){const g=play(o,BOTS[k],R);if(g.over>0){w++;t+=g.t;ac[g.h.filter(h=>h<0).length]++}else if(g.by==='wolf')wolf++;else if(g.by)hd++}out+=` | ${k} ${Math.round(100*w/N)}% ${(t/w).toFixed(0)}t (wolf ${Math.round(100*wolf/N)} hound ${Math.round(100*hd/N)}, across at the end ${ac.join('/')})`}console.log(out);
 if(process.argv[4]==='s'&&s)for(let i=0;i<s.l.length;i+=9){const b=s.l.slice(i,i+9).map(g=>show(g).split('\n'));console.log(b[0].map((_,k)=>b.map(x=>x[k]).join('  ')).join('\n'))}}

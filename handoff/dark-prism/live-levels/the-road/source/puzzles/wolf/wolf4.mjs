// Practice games on paper for the fight with the werewolf at the bridge. Heroes move as in The Road without torches, one move a turn for the team.
export const MAP=["T.....T",".......","~~~~=~~","~~~~=~~","~~~~=~~",".......","..R....","......T","T......",".......","......."];
const W=7,H=MAP.length,N=W*H;const open=[];for(let i=0;i<N;i++){const c=MAP[i/7|0][i%7];open.push(c==='.'||c==='=')}
const DOOR=-9,BR=new Set([18,25,32]),R=s=>s/7|0,C=s=>s%7,gap=(a,b)=>Math.max(Math.abs(R(a)-R(b)),Math.abs(C(a)-C(b)));
const DR=[-1,-1,0,1,1,1,0,-1],DC=[0,1,1,1,0,-1,-1,-1];
const near=[],air=[];for(let i=0;i<N;i++){near.push(DR.map((y,d)=>{const r=R(i)+y,c=C(i)+DC[d];return open[i]&&r>=0&&r<H&&c>=0&&c<W&&open[r*7+c]?r*7+c:-1}));air.push(DR.map((y,d)=>{const r=R(i)+y,c=C(i)+DC[d];return r>=0&&r<H&&c>=0&&c<W&&!'RT'.includes(MAP[r][c])?r*7+c:-1}))}
const KN=[];for(let i=0;i<N;i++)KN.push([[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].map(([a,b])=>[R(i)+a,C(i)+b]).filter(([r,c])=>r>=0&&r<H&&c>=0&&c<W&&open[r*7+c]).map(([r,c])=>r*7+c));
const dist=[];for(let i=0;i<N;i++){const D=new Uint8Array(N).fill(30);dist.push(D);if(!open[i])continue;D[i]=0;const q=[i];for(let k=0;k<q.length;k++)for(const t of near[q[k]])if(t>=0&&D[t]===30){D[t]=D[q[k]]+1;q.push(t)}}
// state: h [warrior, archer, wizard] squares (-1 out), f his facing, w wolf, st his stun, hits, rest, p hounds [square, low, stun], t
export const start=o=>{for(const s of o.at??[51,52,39])if(!open[s])throw Error("bad start "+s);return st0(o)};
const st0=o=>({bow:o.bow?1:0,lit:o.fire==='hand'?1:0,h:o.at??[51,52,39],f:0,w:o.wolf??32,st:o.first??0,hits:0,rest:o.rest??6,low:0,p:(o.hounds??[]).map(s=>[s,0,o.hst??0]),t:0,over:0});
export const clone=g=>({...g,h:[...g.h],p:g.p.map(x=>[...x])});
const NOSH=process.env.NOSH==='1';
const BOWAT=11;const occ=(g,s)=>g.bow&&s===BOWAT?4:g.h.includes(s)?1:s===g.w?3:g.p.some(x=>x[0]===s)?2:0;
const cone=(g,s)=>{if(NOSH)return false;const h=g.h[0];let a=Math.abs(Math.atan2(C(s)-C(h),R(h)-R(s))-Math.atan2(DC[g.f],-DR[g.f]));if(a>Math.PI)a=2*Math.PI-a;return a<=Math.PI/4+.01};
export const TOR={far:[1,2],near:[8,1],edge:[5,1]};const tor=o=>TOR[o.fire]?TOR[o.fire][0]*7+TOR[o.fire][1]:-1;
export const warm=(g,o)=>g.lit||tor(o)>=0&&gap(g.h[1],tor(o))<=1;const lightat=(g,s,o)=>(g.lit&&gap(s,g.h[1])<=1)||(!g.lit&&tor(o)>=0&&gap(s,tor(o))<=1);
export const hittable=(g,o)=>false;
export function moves(g,o){const L=[];const can=(s,t,war)=>{if(t<0)return 0;if(t===DOOR)return o.mode===3||o.mode===2&&!war?1:0;const x=occ(g,t);return !x?1:x===2||x===4?2:x===3&&hittable(g,o)?2:0};
 const [w,a,z]=g.h;const last=h=>o.mode===3&&h===2&&(g.h[0]>=0||g.h[1]>=0);
 if(w>=0){const seen=new Set();for(let d=0;d<8;d++){const t=near[w][d],x=can(w,t,1);if(!x)continue;L.push(['W',t,d,x===2?[t]:[]]);if(t===DOOR)continue;for(let e=0;e<8;e++){const u=near[t][e];if(u<0)continue;const y=u===w?1:can(t,u,1);if(!y)continue;const k=u+'/'+e;if(x===1&&y===1&&seen.has(k))continue;seen.add(k);L.push(['W',u,e,[...(x===2?[t]:[]),...(y===2?[u]:[])]])}}}
 if(a>=0)for(let d=0;d<8;d++){const t=near[a][d],x=can(a,t);if(x)L.push(['A',t,d,x===2?[t]:[]]);if(d&1){let u=air[a][d];for(let i=2;u>=0&&i<=3;i++){u=air[u][d];if(u>=0&&open[u]&&(can(a,u)===2||u===g.w&&g.st>0&&warm(g,o)))L.push(['S',u,d,[u]])}}else if(t>=0){const u=near[t][d];if(!g.lit&&u>=0&&can(a,u)===1)L.push(['A',u,d,[]])}}
 if(z>=0){for(let d=0;d<8;d++)for(let t=z;;){t=near[t][d];if(t<0)break;if(!(d&1)){t=near[t][d];if(t<0)break}const x=can(z,t);if(x&&!(t===DOOR&&last(2)))L.push(['Z',t,d,x===2?[t]:[]]);if(x!==1)break}
  for(let d=0;d<8;d+=2){const t=near[z][d];if(t<0||!(BR.has(t)||t===DOOR)||t===DOOR&&last(2))continue;const x=can(z,t);if(x)L.push(['Z',t,d,x===2?[t]:[]])}
  if(!g.rest&&(gap(z,g.w)<=4||g.p.some(x=>gap(z,x[0])<=4)))L.push(['B',z,0,[]])}
 L.push(['-',-1,0,[]]);return L}
export function hero(g,m,o){const [k,t,d,took]=m;g.t++;for(const s of took){if(s===g.w){g.hits++;g.onb=BR.has(g.w);g.st=0;if(g.hits>=1){g.over=1;return g}
   // thrown back, he howls: hounds come
   const far=[...Array(N).keys()].filter(s=>open[s]&&R(s)>=5&&!occ(g,s)).sort((a,b)=>Math.min(...g.h.map(h=>gap(h,b)))-Math.min(...g.h.map(h=>gap(h,a)))||a-b);g.w=far[0];for(let i=0;i<(o.howl??2);i++)enter(g,o)}
  else if(s===BOWAT&&g.bow)g.bow=0;
  else g.p=g.p.filter(x=>x[0]!==s)}
 if(k==='W'){g.h[0]=t===DOOR?-1:t;g.f=d}else if(k==='A'){g.h[1]=t;if(t===tor(o)&&!o.fixed)g.lit=1}else if(k==='Z')g.h[2]=t===DOOR?-1:t;else if(k==='B'){if(gap(g.h[2],g.w)<=4)g.st=2;for(const x of g.p)if(gap(g.h[2],x[0])<=4)x[2]=2;g.rest=(o.recharge??6)+1}
 if(g.h.every(x=>x<0))g.over=1;return g}
function enter(g,o){const c=[1,5,3,0,6,2,4].map(c=>(H-1)*7+c).find(s=>open[s]&&!occ(g,s));if(c!==undefined&&g.p.length<(o.max??4))g.p.push([c,0,0])}
const KD=[];const kd=(s,t)=>{if(!KD[t]){const D=new Uint8Array(N).fill(30);D[t]=0;const q=[t];for(let i=0;i<q.length;i++)for(const u of KN[q[i]])if(D[u]===30){D[u]=D[q[i]]+1;q.push(u)}KD[t]=D}return KD[t][s]};
export const danger=(g,s,i)=>g.st===0&&KN[g.w].includes(s);
export function enemy(g,o){if(g.rest)g.rest--;const H3=()=>g.h.map((s,i)=>[s,i]).filter(x=>x[0]>=0);
 if(g.st>0){g.st--;g.low=0}else if(o.slow&&!g.low)g.low=1;else{g.low=0;const hit=H3().filter(x=>KN[g.w].includes(x[0]));const open1=hit.filter(x=>!(x[1]===0&&cone(g,g.w)));
  if(open1.length){g.over=-1;g.by='wolf';return g}
  if(hit.length){g.sh=(g.sh??0)+1;if((o.mode===2||o.mode===4)&&BR.has(g.h[0])){g.hits++;if(g.hits>=(o.hits??1)){g.over=1;return g}const far=[...Array(N).keys()].filter(s=>open[s]&&R(s)>=5&&!occ(g,s)).sort((a,b)=>Math.min(...g.h.map(h=>h<0?99:gap(h,b)))-Math.min(...g.h.map(h=>h<0?99:gap(h,a)))||a-b);g.w=far[0];for(let i=0;i<(o.howl??2);i++)enter(g,o)}else g.low=0}
  else{let b=null,v=1e9;for(const t of KN[g.w]){if(occ(g,t))continue;const th=H3().filter(x=>KN[t].includes(x[0])).length,q=Math.min(...H3().map(x=>gap(x[0],t)));let x=(o.fork?-10*th:th?-10:0)+q+t*.001;if(o.chase&&g.h[1]>=0&&R(g.h[1])<2){const a=g.h[1];x=o.chase===2?(kd(t,a)*10+q*.1+t*.001):(KN[t].includes(a)?-20:0)+(o.chase===3&&BR.has(t)?-12:0)+x}if(x<v){v=x;b=t}}if(b!==null)g.w=b}}
 if(!g.over&&g.bow)for(let r=2;r<=5;r++){const t=r*7+4;if(t===g.w||g.p.some(x=>x[0]===t))break;const i=g.h.indexOf(t);if(i<0)continue;if(!(i===0&&cone(g,BOWAT))){g.over=-1;g.by='bolt';return g}break}
 for(const x of g.p){if(g.over)break;if(x[2]){x[2]--;x[1]=0;continue}const T=H3().sort((a,b)=>gap(a[0],x[0])-gap(b[0],x[0]));if(!T.length)break;
  if(lightat(g,x[0],o)){x[1]=0}const jump=T.filter(q=>!lightat(g,q[0],o)&&(gap(q[0],x[0])<=1||gap(q[0],x[0])<=2&&near[x[0]].some(t=>t>=0&&t!==DOOR&&!occ(g,t)&&gap(t,q[0])<=1)));
  if(x[1]&&jump.length){const free=jump.filter(q=>!(q[1]===0&&cone(g,x[0])));if(free.length){g.over=-1;g.by='hound';return g}x[2]=2;x[1]=0;continue}
  if(jump.length){x[1]=1;continue}x[1]=0;const to=near[x[0]].filter(t=>t>=0&&!lightat(g,t,o)&&t!==DOOR&&!occ(g,t)).sort((a,b)=>dist[T[0][0]][a]-dist[T[0][0]][b])[0];if(to!==undefined&&dist[T[0][0]][to]<dist[T[0][0]][x[0]]){x[0]=to}
 }
 if(!g.over&&o.every&&(o.total===undefined||(g.in??0)<o.total)&&g.t>=(o.from??1)&&(g.t-(o.from??1))%o.every===0){enter(g,o);g.in=(g.in??0)+1}return g}
export const turn=(g,m,o)=>{const z=hero(clone(g),m,o);return z.over?z:enemy(z,o)};
export const show=g=>{let s='';for(let r=0;r<H;r++){for(let c=0;c<7;c++){const i=r*7+c,k=g.h.indexOf(i),p=g.p.find(x=>x[0]===i);s+=k>=0?'WAZ'[k]:i===g.w&&g.hits<9?(g.st?'v':'V'):p?(p[1]?'H':'h'):MAP[r][c]}s+='\n'}return s};
const near1=(g,s)=>Math.min(...KN[s].map(t=>dist[t]?.[g.w]??30));
export function value(g,o){if(g.over>0)return 1e5-g.t*20;if(g.over<0)return -1e5+g.t*5;let v=300*g.hits;const [w,a,z]=g.h;
 v-=3*g.p.length;for(const x of g.p)for(const h of g.h)if(h>=0&&gap(h,x[0])<=2)v-=x[1]?6:3;
 if(!g.st)v-=(o.slow&&!g.low?[0,4,30,140]:[0,30,140,300])[g.h.filter((h,i)=>h>=0&&KN[g.w].includes(h)&&!(i===0&&cone(g,g.w))).length];
 const spots=[];for(let d=1;d<8;d+=2){let u=air[g.w][d];for(let i=2;u>=0&&i<=3;i++){u=air[u][d];if(u>=0&&open[u])spots.push(u)}}
 const wm=u=>g.lit||tor(o)>=0&&gap(u,tor(o))<=1;const best=Math.min(30,...spots.filter(wm).map(u=>dist[a][u]));
 if(!warm(g,o))v-=5*Math.max(0,dist[a][tor(o)]-1);else v+=12;
 if(g.bow){v-=25;v-=5*Math.min(dist[w][18]+1,12);for(let r=2;r<=5;r++){const t=r*7+4;if(g.h[1]===t||g.h[2]===t)v-=4}}
 if(g.st>0)v+=best===0?150:best===1&&g.st>1?90:-20-3*best;else{v-=3*Math.min(best,6);v-=2*Math.max(0,gap(z,g.w)-4);v-=2*g.rest;if(!g.rest)v+=6}
 return v}
export const rng=s=>()=>{s=Math.imul(s^s>>>15,2246822519)+0x6D2B79F5|0;return((s^s>>>13)>>>0)/4294967296};
// b: {depth, wide, noise, slip, see}
export function pick(g,o,b,R){const L=moves(g,o);if(R()<b.slip)return L[R()*L.length|0];
 const go=(g,n)=>{if(g.over||!n)return value(g,o);let q=-1e9;for(const z of moves(g,o).map(m=>turn(g,m,o)).map(z=>[value(z,o),z]).sort((x,y)=>y[0]-x[0]).slice(0,b.wide))q=Math.max(q,go(z[1],n-1));return q};
 let best=null,v=-1e9;const all=L.map(m=>{const z=turn(g,m,o);let x=value(z,o);if(z.over<0&&R()>b.see)x=value(hero(clone(g),m,o),o);return[x,m,z]}).sort((x,y)=>y[0]-x[0]);
 for(const [x0,m,z] of b.depth?all.slice(0,b.wide*2):all){const x=(b.depth&&!z.over?go(z,b.depth):x0)+R()*b.noise;if(x>v){v=x;best=m}}return best}
export const BOTS={beginner:{depth:0,wide:0,noise:14,slip:.1,see:.8},usual:{depth:0,wide:0,noise:6,slip:.04,see:.93},careful:{depth:2,wide:6,noise:3,slip:0,see:1}};
export function play(o,b,R,max=60){let g=start(o);while(!g.over&&g.t<max)g=turn(g,pick(g,o,b,R),o);return g}
// shortest win: beam
export function solve(o,cap=20000,max=30){let L=new Map([['0',{g:start(o),p:null,m:null}]]);for(let t=1;t<=max;t++){const nx=new Map();for(const x of L.values())for(const m of moves(x.g,o)){const z=turn(x.g,m,o);if(z.over>0){const l=[z];const ms=[m];let y=x;while(y){l.unshift(y.g);if(y.m)ms.unshift(y.m);y=y.p}return{t,l,ms}}if(z.over)continue;const k=[z.h,z.f,z.w,z.st,z.hits,z.lit,z.bow,z.in,z.rest,z.low,z.p.map(q=>q.join('.')).sort()].join();if(!nx.has(k))nx.set(k,{g:z,p:x,m})}
  L=nx;if(L.size>cap)L=new Map([...L.entries()].map(e=>[value(e[1].g,o)+Math.random()*(o.rnd??25),e]).sort((a,b)=>b[0]-a[0]).slice(0,cap).map(x=>x[1]));if(!L.size)return null}return null}
if(process.argv[1].endsWith('wolf4.mjs')){const o=JSON.parse(process.argv[2]),n=+(process.argv[3]??200);const s=o.nos?null:solve(o,+(process.argv[5]??6000),o.len??30);let out=JSON.stringify(o)+' shortest '+(s?.t??'none');
 for(const k in BOTS){const R=rng(5);const ac=[0,0,0,0];let bo=0,br=0,sh=0,w=0,t=0,wolf=0,hd=0,N=k==='careful'?Math.min(n,30):n;for(let i=0;i<N;i++){const g=play(o,BOTS[k],R);sh+=g.sh??0;if(g.over>0){w++;t+=g.t;if(g.onb)br++;ac[g.h.filter(h=>h<0).length]++}else if(g.by==='wolf')wolf++;else if(g.by==='bolt')bo++;else if(g.by)hd++}out+=` | ${k} ${Math.round(100*w/N)}% ${(t/w).toFixed(0)}t (bolt ${Math.round(100*bo/N)} wolf ${Math.round(100*wolf/N)} hound ${Math.round(100*hd/N)}, on the bridge ${Math.round(100*br/w)}% shield used ${(sh/N).toFixed(1)})`}console.log(out);
 if(process.argv[4]==='s'&&s)for(let i=0;i<s.l.length;i+=9){const b=s.l.slice(i,i+9).map(g=>show(g).split('\n'));console.log(b[0].map((_,k)=>b.map(x=>x[k]).join('  ')).join('\n'))}}

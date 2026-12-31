// The Road as a long, narrow road with several torches that burn out. Rough copy, practice games only.
import {rng} from './torch.mjs';export {rng};
export const MAPS={c:["  D    ","~~=~~~~","~~=~~~~","~~=~~~~","......T","T..R...","t......","...T...",".....SK","T.....K","..T....","......t","T..R...","....T..",".t.....","......T","..T....","...t...","..W.A..","T.....T"],
 d:["  D    ","~~=~~~~","~~=~~~~","~~=~~~~","......T","T..R...","t......","...T..t",".....SK","T.....K","..T....","t.....t","T..R...","....T..",".t...t.","......T","..T....","...t...","..W.A..","T.....T"],a:["  D    ","~~=~~~~","~~=~~~~","~~=~~~~","......T","T......","....T..","R.....t","..T....",".....T.","T......","...T...","KS...T.","K......","....T..",".T....t",".......","...R..T","T......","t....T.","..T....",".......",".T...T.","...t...","..W.A..","T.....T"],
 b:["    D  ","~~~~=~~","~~~~=~~","~~~~=~~","T......","...T..T",".......","t.T....",".....R.",".T.....","......T","..T....",".....SK","T.....K","...T...","t......",".....T.","..R....","T.....T","...T..t",".......",".T.....",".....T.","...t...","..W.A..","T.....T"]};
const DIR=[[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1]];
export function board(name,o={}){const map=MAPS[name]??name,R=map.length,C=map[0].length,N=R*C,ch=[...map.join('')];const K={fuel:12,every:3,size:1,grow:99,cap:7,reach:2,start:3,far:9,keep:2,daze:3,burst:4,burstTurns:2,recharge:7,...o};
 const near=Array.from({length:N},(_,s)=>{const r=s/C|0,c=s%C;return DIR.map(([a,b])=>r+a>=0&&r+a<R&&c+b>=0&&c+b<C?(r+a)*C+c+b:-1)});const solid=ch.map(x=>'TRK '.includes(x)),water=ch.map(x=>x==='~'),bridge=ch.map(x=>x==='='),D=ch.indexOf('D');
 const all=x=>ch.flatMap((y,i)=>y===x?[i]:[]);const B={K,ch,map,R,C,N,near,solid,water,bridge,D,shield:ch.indexOf('S'),torches:all('t'),W:ch.indexOf('W'),A:ch.indexOf('A')};B.cheb=(a,b)=>Math.max(Math.abs((a/C|0)-(b/C|0)),Math.abs(a%C-b%C));
 const flood=(from)=>{const d=new Int16Array(N).fill(999),q=[from];d[from]=0;for(let k=0;k<q.length;k++)for(const t of near[q[k]])if(t>=0&&d[t]===999&&!solid[t]&&!water[t]){d[t]=d[q[k]]+1;q.push(t)}return d};B.toD=flood(D);B.toS=flood(B.shield);B.toT=B.torches.map(flood);B.side=[...Array(N).keys()].filter(s=>!solid[s]&&!water[s]&&!bridge[s]&&s!==D);return B}
export function start(B){return {h:[0,B.W,B.A,-1],out:0,lamp:[0,0,0,0],ground:[],left:B.torches.map(p=>p),hounds:[],act:1,turn:1,shield:false,face:0,bow:true,burst:0,took:0,over:0,why:'',passes:0,taken:0}}
export const clone=g=>({...g,h:[...g.h],lamp:[...g.lamp],ground:g.ground.map(x=>({...x})),left:[...g.left],hounds:g.hounds.map(x=>({...x}))});
const heroAt=(g,s)=>{for(let i=1;i<4;i++)if(g.h[i]===s)return i;return 0},hAt=(g,s)=>g.hounds.findIndex(x=>x.p===s);
export const lit=(B,g,s)=>{for(let i=1;i<4;i++)if(g.lamp[i]>0&&g.h[i]>=0&&B.cheb(g.h[i],s)<=1)return true;return g.ground.some(x=>x.fuel>0&&B.cheb(x.p,s)<=1)};
const free=(B,g,s)=>s>=0&&!B.solid[s]&&!B.water[s]&&!(B.bridge[s]&&g.act===1)&&s!==B.D||s===B.D&&g.act===2;
const walk=(B,g,s)=>s>=0&&!B.solid[s]&&!B.water[s]&&!(B.bridge[s]&&g.act===1)&&s!==B.D;
export function moves(B,g){const L=[{k:'wait'}];
 for(let i=1;i<4;i++){const s=g.h[i];if(s<0)continue;const can=t=>free(B,g,t)&&!heroAt(g,t)&&!(t===B.D&&i===3&&(g.h[1]>=0||g.h[2]>=0));const on=(t,cap=true)=>can(t)&&(cap||hAt(g,t)<0&&!(t===B.D&&g.bow));const put=(t,mid=-1)=>L.push({k:'go',i,t,mid});
  if(g.lamp[i]>0){for(const t of B.near[s])if(on(t))put(t);for(let j=1;j<4;j++)if(j!==i&&g.h[j]>=0&&g.lamp[j]<=0&&B.cheb(g.h[j],s)===1)L.push({k:'pass',i,j});continue}
  const stop=t=>t===B.D||i===1&&t===B.shield&&!g.shield||g.left.includes(t)||g.ground.some(x=>x.p===t);
  if(i===1){const seen=new Set();for(const t of B.near[s])if(on(t)){put(t);if(stop(t))continue;const cap=hAt(g,t)>=0;for(const u of B.near[t])if(u!==s&&on(u)&&!(seen.has(u)&&!cap)&&!(B.near[s].includes(u)&&!cap)){seen.add(u);put(u,t)}}}
  if(i===2){for(const t of B.near[s])if(on(t))put(t);for(let d=0;d<8;d+=2){const a=B.near[s][d],b=a>=0?B.near[a][d]:-1;if(b>=0&&on(b,false))put(b)}
   for(let d=1;d<8;d+=2){let t=s;for(let n=1;n<=3;n++){t=B.near[t][d];if(t<0||B.solid[t])break;if(n>1&&hAt(g,t)>=0)L.push({k:'shoot',i,t})}}}
  if(i===3){for(let d=1;d<8;d+=2){let t=s;for(;;){t=B.near[t][d];if(t<0||!on(t))break;put(t);if(hAt(g,t)>=0)break}}
   for(let d=0;d<8;d+=2){let t=s;for(let n=1;n<12;n++){t=B.near[t][d];if(t<0||B.solid[t]&&t!==B.D)break;if(n%2===0){if(!on(t))break;put(t);if(hAt(g,t)>=0)break}else if(n===1&&on(t)&&(B.bridge[s]||B.bridge[t]||t===B.D))put(t)}}
   if(!g.burst&&g.hounds.some(x=>!x.stun&&B.cheb(x.p,s)<=B.K.burst))L.push({k:'burst',i})}}
 return L}
function kill(g,s){const k=hAt(g,s);if(k>=0){g.hounds.splice(k,1);g.took++}}
export function play(B,g,m){if(m.k==='pass'){g.lamp[m.j]=g.lamp[m.i];g.lamp[m.i]=0;g.passes++}
 else if(m.k==='shoot')kill(g,m.t);
 else if(m.k==='burst'){for(const x of g.hounds)if(B.cheb(x.p,g.h[3])<=B.K.burst){x.stun=B.K.burstTurns;x.low=false}g.burst=B.K.recharge}
 else if(m.k==='go'){const s=g.h[m.i];if(m.mid>=0)kill(g,m.mid);kill(g,m.t);if(m.i===1)g.face=B.near[m.mid>=0?m.mid:s].indexOf(m.t);g.h[m.i]=m.t;if(m.t===B.shield&&m.i===1)g.shield=true;
  const k=g.left.indexOf(m.t);if(k>=0){g.left.splice(k,1);g.taken++;g.lamp[m.i]=B.K.fuel+1}const q=g.ground.findIndex(x=>x.p===m.t);if(q>=0){g.lamp[m.i]=Math.max(g.lamp[m.i],g.ground[q].fuel);g.ground.splice(q,1)}
  if(m.t===B.D){g.bow=false;g.h[m.i]=-1;g.lamp[m.i]=0;g.out|=1<<m.i;if(g.out===14){g.over=1;g.why='won'}}}
 return g}
const stops=(B,g,i,from)=>{if(i!==1||!g.shield||g.lamp[1]>0)return false;const C=B.C,s=g.h[1],a=(from/C|0)-(s/C|0),b=from%C-s%C,ang=Math.atan2(b,-a),f=DIR[g.face]??[-1,0],fa=Math.atan2(f[1],-f[0]);let d=Math.abs(ang-fa);if(d>Math.PI)d=2*Math.PI-d;return d<=Math.PI/4+.01};
function fall(B,g,i,why){if(g.act===2){g.over=-1;g.why=why;g.lost=i;return}const s=g.h[i];g.act=2;g.fallAt=g.turn;g.fallWhy=why;g.fallRow=s/B.C|0;const spot=B.side.filter(t=>walk(B,g,t)&&!heroAt(g,t)&&hAt(g,t)<0&&!g.left.includes(t)).sort((a,b)=>B.cheb(a,s)-B.cheb(b,s)||a-b)[0];g.h[3]=spot;
 g.hounds=g.hounds.sort((a,b)=>B.cheb(a.p,s)-B.cheb(b.p,s)).slice(0,B.K.keep).map(x=>({p:x.p,low:false,stun:B.K.daze}));g.lightTurn=g.turn;
 // his light puts new fire in one torch: whoever holds one, or the one who fell
 const j=[1,2,3].find(j=>g.lamp[j]>0)??i;g.lamp[j]=B.K.fuel2??B.K.fuel}
export function enemy(B,g){const K=B.K;if(g.over)return g;if(g.burst)g.burst--;for(let i=1;i<4;i++)if(g.lamp[i]>0)g.lamp[i]--;for(const x of g.ground)x.fuel--;g.ground=g.ground.filter(x=>x.fuel>0);
 if(g.bow&&g.act===2){let t=B.D;for(let n=1;n<=4;n++){t=B.near[t][4];const i=heroAt(g,t);if(i){if(!stops(B,g,i,B.D)){fall(B,g,i,'bolt');return g}break}}}
 const H=[1,2,3].filter(i=>g.h[i]>=0),pos=H.map(i=>g.h[i]);const dist=t=>Math.min(...pos.map(s=>B.cheb(t,s)));
 let d=null;const steps=()=>{if(d)return d;d=new Int16Array(B.N).fill(999);const q=[];for(const s of pos){d[s]=0;q.push(s)}for(let k=0;k<q.length;k++){if(d[q[k]]>10)break;for(const t of B.near[q[k]])if(t>=0&&d[t]===999&&walk(B,g,t)){d[t]=d[q[k]]+1;q.push(t)}}return d};
 g.hounds=g.hounds.filter(x=>dist(x.p)<=K.far);
 for(const x of [...g.hounds].sort((a,b)=>dist(a.p)-dist(b.p))){if(x.stun){x.stun--;continue}
  if(lit(B,g,x.p)){x.low=false;const o=B.near[x.p].filter(t=>walk(B,g,t)&&hAt(g,t)<0&&!heroAt(g,t)&&!lit(B,g,t));if(o.length)x.p=o.sort((a,b)=>dist(a)-dist(b))[0];continue}
  const ok=t=>t>=0&&walk(B,g,t)&&hAt(g,t)<0&&!heroAt(g,t)&&!lit(B,g,t);
  const prey=()=>H.filter(i=>!lit(B,g,g.h[i])&&(B.cheb(x.p,g.h[i])<=1||B.cheb(x.p,g.h[i])<=K.reach&&B.near[x.p].some(t=>ok(t)&&B.cheb(t,g.h[i])<=1))).sort((a,b)=>B.cheb(x.p,g.h[a])-B.cheb(x.p,g.h[b]));
  if(x.low){const p=prey(),hit=p.find(i=>!stops(B,g,i,x.p));if(hit){fall(B,g,hit,'lunge');return g}if(p.length){x.stun=2;x.low=false;continue}}
  if(prey().length){x.low=true;continue}
  const e=steps(),o=B.near[x.p].filter(ok).sort((a,b)=>e[a]-e[b]||dist(a)-dist(b))[0];if(o!==undefined&&e[o]<e[x.p]&&dist(x.p)>1)x.p=o;x.low=dist(x.p)<=K.reach}
 const T=g.act===1?g.turn-K.start:g.turn-g.lightTurn-K.daze-1;if(T>=0&&T%(g.act===2&&K.every2||K.every)===0&&g.hounds.length<K.cap){const n=K.size+Math.floor(T/K.grow);const at=B.side.filter(s=>{const q=dist(s);return q>=4&&q<=6&&hAt(g,s)<0&&!lit(B,g,s)&&(s%B.C===0||s%B.C===B.C-1||q===6||(s/B.C|0)===B.R-1)});for(let i=0;i<n&&at.length&&g.hounds.length<K.cap;i++){const k=(g.turn*7+i*13)%at.length;g.hounds.push({p:at.splice(k,1)[0],low:false,stun:0})}}
 g.turn++;return g}
// ---- players. o.pair: always side by side. ----
export function value(B,g,o){if(g.over>0)return 1e5-g.turn*20;if(g.over<0)return -1e5+g.turn*5;let v=0;const H=[1,2,3].filter(i=>g.h[i]>=0),fuel=Math.max(...g.lamp,...g.ground.map(x=>x.fuel),0);
 for(const i of H){const s=g.h[i];let q=B.toD[s];if(g.act===1)q=Math.max(q,5);if(g.act===2&&i===3&&(g.h[1]>=0||g.h[2]>=0))q=Math.max(q,g.bow?5:4);if(g.act===2&&i===2&&g.h[1]>=0&&g.bow)q=Math.max(q,5);if(i===1&&!g.shield&&!o.noS)q=Math.min(B.toS[s]+B.toD[B.shield],q+30)+3;v-=5*q;
  if(!lit(B,g,s)){for(const x of g.hounds)if(!x.stun){const e=B.cheb(x.p,s);if(e<=3)v-=x.low?28:8}v-=3}else v+=5}
 for(let i=1;i<4;i++)if(g.out>>i&1)v+=30;if(g.shield)v+=15;if(g.act===2&&g.bow&&g.lamp[1]>0&&g.h[1]>=0&&B.toD[g.h[1]]<=6)v-=30;v+=4*Math.min(fuel,8);
 // is there a torch in reach before this one goes out?
 if(g.left.length){let q=99;g.left.forEach(p=>{const k=B.torches.indexOf(p);if((p/B.C|0)<=Math.max(...H.map(i=>g.h[i]/B.C|0))+1)for(const i of H)q=Math.min(q,B.toT[k][g.h[i]]/(g.lamp[i]>0?1:i===1||i===2?1.7:1))});if(q<99){v-=2.2*q;if(q>fuel)v-=6*Math.min(6,q-fuel)}}
 v+=5*g.took*(o.kill??1);v-=2*g.hounds.length;if(g.act===2)v-=o.fallCost??40;if(o.pair&&g.act===1)for(const i of H)for(const j of H)if(i<j)v-=o.pair*Math.max(0,B.cheb(g.h[i],g.h[j])-1);else;return v}
const spot=g=>g.h.join()+'|'+g.lamp.map(x=>x>0?1:0).join('');
export function simple(B,g,o,R0){let b=[-1e9];for(const m of moves(B,g)){const z=play(B,clone(g),m);let v;if(z.over)v=value(B,z,o);else{const y=enemy(B,clone(z));const bad=y.over<0||y.act!==z.act;v=bad&&R0()>.85?value(B,z,o):value(B,y,o)}v+=R0()*12-6*(o.been.get(spot(z))??0)-(m.k==='wait'?8:0);if(v>b[0])b=[v,m]}return b[1]}
export function careful(B,g,o,R0){const W=o.width??8,n=o.n??2;const turn=(g,m)=>enemy(B,play(B,clone(g),m));const go=(g,n)=>{if(g.over||!n)return value(B,g,o);let b=-1e9;const L=moves(B,g).map(m=>{const z=turn(g,m);return[value(B,z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,W);for(const[,z]of L)b=Math.max(b,go(z,n-1));return b};let b=[-1e9];const L=moves(B,g).map(m=>{const z=turn(g,m);return[value(B,z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,W*2);for(const[,z,m]of L){const v=go(z,n-1)+R0()*2-5*(o.been.get(spot(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function waiter(B,g,o,R0){if(!g.lamp.some(x=>x>0)&&!g.ground.length&&g.taken)return simple(B,g,{...o,kill:9},R0);return g.taken?moves(B,g).find(m=>m.k==='shoot')??{k:'wait'}:simple(B,g,o,R0)}
export function game(B,o,R0,max=110,each){const g=start(B);o={...o,been:new Map()};const st={n:0,apart:0,dark:0,two:0,most:0,sum:0,hold:[0,0,0,0]};while(!g.over&&st.n<max){const m=(o.play??simple)(B,g,o,R0);each?.(g,m);play(B,g,m);enemy(B,g);st.n++;st.most=Math.max(st.most,g.hounds.length);st.sum+=g.hounds.length;
  if(g.act===1&&g.h[1]>=0&&g.h[2]>=0){st.a1=(st.a1||0)+1;if(B.cheb(g.h[1],g.h[2])>1)st.apart++}if(![1,2,3].every(i=>g.h[i]<0||lit(B,g,g.h[i])))st.dark++;if(g.lamp.filter(x=>x>0).length>1)st.two++;for(let i=1;i<4;i++)if(g.lamp[i]>0)st.hold[i]++;const k=spot(g);o.been.set(k,(o.been.get(k)||0)+1)}each?.(g);return Object.assign(st,{g,over:g.over,act:g.act})}
export function many(B,o,N0,seed=1,max){const R0=rng(seed),S=[];for(let i=0;i<N0;i++)S.push(game(B,o,R0,max));const F=S.filter(s=>s.act===2),p=(f,Q=S)=>(Q.length?100*Q.filter(f).length/Q.length:0).toFixed(0).padStart(3)+'%',a=(f,Q=S)=>Q.length?(Q.reduce((q,s)=>q+f(s),0)/Q.length).toFixed(1):'-';const hold=[1,2,3].map(i=>S.reduce((q,s)=>q+s.hold[i],0)),T=hold.reduce((x,y)=>x+y)||1;
 return `won ${p(s=>s.over>0)} open ${p(s=>!s.over)} fell ${p(s=>s.act===2)} wonIfRiver ${p(s=>s.over>0,F.filter(s=>s.g.fallRow<=6))} else ${p(s=>s.over>0,F.filter(s=>s.g.fallRow>6))} turn ${a(s=>s.g.fallAt,F)} row ${a(s=>s.g.fallRow,F)} atRiver ${p(s=>s.g.fallRow<=6,F)} turns ${a(s=>s.n)} torches ${a(s=>s.g.taken)} apart ${a(s=>100*s.apart/(s.a1||1))}% dark ${a(s=>100*s.dark/s.n)}% two ${a(s=>100*s.two/s.n)}% pass ${a(s=>s.g.passes)} shield ${p(s=>s.g.shield)} hounds avg ${a(s=>s.sum/s.n)} most ${Math.max(...S.map(s=>s.most))} hold W/A/Z ${hold.map(x=>(100*x/T).toFixed(0)).join('/')} bolt ${p(s=>s.why==='bolt'||s.g.why==='bolt')}`}

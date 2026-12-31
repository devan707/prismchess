// The Road with creeping hounds and one torch. A rough copy for practice games only, nothing of the game itself.
export const rng=s0=>()=>{s0=s0+0x6D2B79F5|0;let t=Math.imul(s0^s0>>>15,1|s0);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const MAPS={easy:["  D      ","~~=~~~~~~","~~=~~~~~~","~~=~~~~~~",".......T.","T..R....T","KS..T....","KT.....T.",".........","...T.fT..",".T..AW..R"],
 normal:["      D  ","~~~~~~=~~","~~~~~~=~~","~~~~~~=~~",".T.......",".....R..T","T.T....SK",".......TK","......T..","..T.f....","R..WA..T."]};
const C=9,R=11,N=99,DIR=[[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1]];
export const RULES={creep:1,reach:2,crouch:true,push:true,litbow:true,bow:'column',drop:true,every:3,first:2,grow:9,cap:9,total:16,least:4,daze:3,burst:4,burstTurns:2,recharge:7,gates:null,brave:0,burn:0,fires:null};
export function board(name,o={}){const map=MAPS[name],K={...RULES,...o};const near=Array.from({length:N},(_,s)=>{const r=s/C|0,c=s%C;return DIR.map(([a,b])=>r+a>=0&&r+a<R&&c+b>=0&&c+b<C?(r+a)*C+c+b:-1)});
 const ch=[...map.join('')],solid=ch.map(x=>'TRK'.includes(x)||x===' '),water=ch.map(x=>x==='~'),bridge=ch.map(x=>x==='='),D=ch.indexOf('D');
 const gates=K.gates??[82,72,80,63,86,71,54,89].filter(s=>!solid[s]&&!water[s]);
 const cheb=(a,b)=>Math.max(Math.abs((a/C|0)-(b/C|0)),Math.abs(a%C-b%C));
 return {K,ch,near,solid,water,bridge,D,gates,cheb,shield:ch.indexOf('S'),fire:ch.indexOf('f'),fires:new Set(K.fires??[]),W:ch.indexOf('W'),A:ch.indexOf('A')}}
export function start(B){return {h:[0,B.W,B.A,-1],out:0,holder:0,torch:B.fire,hounds:[],act:1,turn:1,shield:false,face:0,bow:true,burst:0,took:0,came:0,over:0,why:'',passes:0,aim:-1,men:[],fuel:B.K.burn||999}}
export const clone=g=>({...g,h:[...g.h],hounds:g.hounds.map(x=>({...x})),men:g.men.map(x=>({...x}))});
const free=(B,g,s)=>s>=0&&!B.solid[s]&&!B.water[s]&&!(B.bridge[s]&&g.act===1)&&!(s===B.D&&g.act===1)||s===B.D&&g.act===2;
const heroAt=(g,s)=>{for(let i=1;i<4;i++)if(g.h[i]===s)return i;return 0},hAt=(g,s)=>{const k=g.hounds.findIndex(x=>x.p===s);return k>=0?k:g.men.some(x=>x.p===s)?99:-1};
export const torchAt=g=>g.fuel<=0?-1:g.holder?g.h[g.holder]:g.torch;
export const hold=(B,g)=>{const K=B.K;if(!K.brave)return 0;const f=g.act===1?K.fade1:K.fade2,t=g.act===1?g.turn:g.turn-g.lightTurn;return Math.max(K.min??2,K.brave-(f?Math.floor(t/f):0))};
export const lit=(B,g,s)=>{const t=torchAt(g);return t>=0&&s>=0&&B.cheb(t,s)<=1};
// moves: {h, path:[...], kind}
export function moves(B,g){const L=[{k:'wait'}];
 for(let i=1;i<4;i++){const s=g.h[i];if(s<0)continue;const can=t=>free(B,g,t)&&!heroAt(g,t)&&!(t===B.D&&i===3&&(g.h[1]>=0||g.h[2]>=0));const on=(t,cap=true)=>can(t)&&(cap||hAt(g,t)<0&&!(t===B.D&&g.bow));
  const put=(t,mid=-1)=>L.push({k:'go',i,t,mid});
  if(g.holder===i){for(const t of B.near[s])if(on(t))put(t);for(let j=1;j<4;j++)if(j!==i&&g.h[j]>=0&&B.cheb(g.h[j],s)===1)L.push({k:'pass',i,j});continue}
  if(i===1){const seen=new Set();for(const t of B.near[s])if(on(t)){put(t);if(t===B.D||t===B.shield&&!g.shield||t===g.torch&&!g.holder)continue;const cap=hAt(g,t)>=0;for(const u of B.near[t])if(u!==s&&on(u)&&!(seen.has(u)&&!cap)&&!(B.near[s].includes(u)&&!cap)){seen.add(u);put(u,t)}}}
  if(i===2){for(const t of B.near[s])if(on(t))put(t);for(let d=0;d<8;d+=2){const a=B.near[s][d],b=a>=0?B.near[a][d]:-1;if(b>=0&&on(b,false))put(b)}
   for(let d=1;d<8;d+=2){let t=s;for(let n=1;n<=3;n++){t=B.near[t][d];if(t<0||B.solid[t]&&t!==B.D)break;if(n>1&&(hAt(g,t)>=0||t===B.D&&g.bow))L.push({k:'shoot',i,t})}}}
  if(i===3){for(let d=1;d<8;d+=2){let t=s;for(;;){t=B.near[t][d];if(t<0||!on(t))break;put(t);if(hAt(g,t)>=0)break}}
   for(let d=0;d<8;d+=2){let t=s;for(let n=1;n<9;n++){t=B.near[t][d];if(t<0||B.solid[t]&&t!==B.D)break;if(n%2===0){if(!on(t))break;put(t);if(hAt(g,t)>=0)break}else if(n===1&&on(t)&&(B.bridge[s]||B.bridge[t]||t===B.D))put(t)}}
   if(!g.burst&&g.act===2&&g.hounds.some(x=>!x.stun&&B.cheb(x.p,s)<=B.K.burst))L.push({k:'burst',i})}}
 return L}
function kill(g,s){const q=g.men.findIndex(x=>x.p===s);if(q>=0){g.men.splice(q,1);g.took++;return}const k=hAt(g,s);if(k>=0){g.hounds.splice(k,1);g.took++}}
export function play(B,g,m){if(m.k==='pass'){g.holder=m.j;g.passes++}
 else if(m.k==='shoot'){if(m.t===B.D)g.bow=false;else kill(g,m.t)}
 else if(m.k==='burst'){for(const x of [...g.hounds,...g.men])if(B.cheb(x.p,g.h[3])<=B.K.burst){x.stun=B.K.burstTurns;x.low=false}g.burst=B.K.recharge}
 else if(m.k==='go'){const s=g.h[m.i];if(m.mid>=0)kill(g,m.mid);kill(g,m.t);if(m.i===1)g.face=B.near[m.mid>=0?m.mid:s].indexOf(m.t);g.h[m.i]=m.t;
  if(m.t===B.shield&&m.i===1)g.shield=true;if(!g.holder&&m.t===g.torch){g.holder=m.i;g.torch=-1}
  if(m.t===B.D){g.bow=false;g.h[m.i]=-1;g.out|=1<<m.i;if(g.holder===m.i){g.holder=0;g.torch=-1}if(g.out===14){g.over=1;g.why='won'}}}
 return g}
/** Does the Warrior's shield face something that comes from a? */
const stops=(B,g,i,from)=>{if(i!==1||!g.shield||g.holder===1)return false;const s=g.h[1],a=(from/C|0)-(s/C|0),b=from%C-s%C,ang=Math.atan2(b,-a),f=DIR[g.face],fa=Math.atan2(f[1],-f[0]);let d=Math.abs(ang-fa);if(d>Math.PI)d=2*Math.PI-d;return d<=Math.PI/4+.01};
/** Can it get from a to b, two squares at most, with nothing solid between? */
function reach(B,g,a,b,n){if(B.cheb(a,b)<=1)return true;if(B.cheb(a,b)>n)return false;if(n<=2)return B.near[a].some(t=>t>=0&&walk(B,g,t)&&hAt(g,t)<0&&!heroAt(g,t)&&!lit(B,g,t)&&B.cheb(t,b)<=1);
 return B.near[a].some(t=>t>=0&&walk(B,g,t)&&hAt(g,t)<0&&!heroAt(g,t)&&!lit(B,g,t)&&B.cheb(t,b)<=n-1&&reach(B,g,t,b,n-1))}
export function closed(B,g){const t=torchAt(g);if(t<0)return 0;let n=0;const r=t/C|0,c=t%C;for(let d=0;d<8;d+=2){const [a,b]=DIR[d];const on=x=>{const y=(x/C|0)-r,z=x%C-c;return a?y*a>=1&&Math.abs(z)<=y*a:z*b>=1&&Math.abs(y)<=z*b};
 const hound=g.hounds.some(x=>x.low&&!x.stun&&B.cheb(x.p,t)<=3&&on(x.p));let open=false;for(let s=0;s<N&&!open;s++)if(B.cheb(s,t)===2&&on(s)&&walk(B,g,s))open=true;if(hound||B.K.walls!==false&&!open)n++}return n}
const walk=(B,g,s)=>s>=0&&!B.solid[s]&&!B.water[s]&&!(B.bridge[s]&&g.act===1)&&s!==B.D;
function steps(B,g,goals){const d=new Int8Array(N).fill(99),q=[];for(const s of goals){d[s]=0;q.push(s)}for(let k=0;k<q.length;k++)for(const t of B.near[q[k]])if(t>=0&&d[t]===99&&walk(B,g,t)&&!lit(B,g,t)){d[t]=d[q[k]]+1;q.push(t)}return d}
function fall(B,g,i,why){if(g.act===2){g.over=-1;g.why=why;g.lost=i;return}
 // the first fall: the Wizard's light
 const s=g.h[i];if(!B.K.drop&&g.holder===i){g.holder=0;g.torch=-1}g.act=2;g.fallAt=g.turn;g.fallWhy=why;g.fallWho=i;g.tookBefore=g.took;const spot=[...Array(N).keys()].filter(t=>walk(B,g,t)&&!heroAt(g,t)&&hAt(g,t)<0&&t!==g.torch).sort((a,b)=>B.cheb(a,s)-B.cheb(b,s)||(a/C|0)-(b/C|0))[0];g.h[3]=spot;
 g.hounds=g.hounds.sort((a,b)=>B.cheb(a.p,s)-B.cheb(b.p,s)).slice(0,B.K.stay??2).map(x=>({p:x.p,low:false,stun:B.K.daze}));g.lightTurn=g.turn;if(B.K.burn)g.fuel=B.K.burn;g.came=g.hounds.length;g.left=Math.max(B.K.least,B.K.total-g.took)}
export function enemy(B,g){const K=B.K;if(g.over)return g;if(g.burst)g.burst--;
 if(K.burn){if(g.holder&&g.fuel>0)g.fuel--;if(g.holder&&B.fires.has(g.h[g.holder]))g.fuel=K.burn}
 const T0=torchAt(g),dare=K.ring?closed(B,g)>=K.ring:K.brave&&g.hounds.filter(x=>x.low&&!x.stun&&T0>=0&&B.cheb(x.p,T0)<=3).length>=hold(B,g);g.dare=dare;
 // the Crossbowman, down the bridge and the road behind it
 if(g.bow&&g.act===2||g.bow&&K.bowFirst){let lines=[4];if(K.bow==='three')lines=[3,4,5];let shot=0,aim=-1;for(const d of lines){let t=B.D;for(let n=1;n<=(K.bolt??4);n++){t=B.near[t][d];if(t<0||B.solid[t])break;const i=heroAt(g,t);if(i){if(K.litbow&&!lit(B,g,t))continue;aim=d;if(!K.aims||g.aim===d){if(!stops(B,g,i,B.D)&&!shot){shot=1;fall(B,g,i,'bolt')}}break}}}g.aim=aim;if(g.over||shot)return g}
 const H=()=>[1,2,3].filter(i=>g.h[i]>=0);
 const order=[...g.hounds].sort((a,b)=>Math.min(...H().map(i=>B.cheb(a.p,g.h[i])))-Math.min(...H().map(i=>B.cheb(b.p,g.h[i]))));
 for(const x of order){if(x.stun){x.stun--;continue}
  if(lit(B,g,x.p)){x.low=false;if(K.push){const t0=torchAt(g);const o=B.near[x.p].filter(t=>walk(B,g,t)&&hAt(g,t)<0&&!heroAt(g,t)&&!lit(B,g,t));if(o.length){const mine=H().map(i=>g.h[i]);x.p=o.sort((a,b)=>B.cheb(b,t0)-B.cheb(a,t0)||Math.min(...mine.map(m=>B.cheb(a,m)))-Math.min(...mine.map(m=>B.cheb(b,m))))[0]}}continue}
  const prey=()=>H().filter(i=>(dare||!lit(B,g,g.h[i]))&&(dare?B.cheb(x.p,g.h[i])<=K.reach:reach(B,g,x.p,g.h[i],K.reach))).sort((a,b)=>B.cheb(x.p,g.h[a])-B.cheb(x.p,g.h[b]));
  if(x.low||!K.crouch){const p=prey();const hit=p.find(i=>!stops(B,g,i,x.p));if(hit){const s=g.h[hit];fall(B,g,hit,'lunge');return g}if(p.length){x.stun=2;x.low=false;continue}}
  const near=H().some(i=>reach(B,g,x.p,g.h[i],K.reach)||B.cheb(x.p,g.h[i])<=K.reach);
  const open=prey();
  if(open.length){x.low=true;continue}
  // creep one square closer to whoever is nearest, keeping out of the light
  for(let n=0;n<K.creep;n++){const goals=H().map(i=>g.h[i]);const dist=t=>Math.min(...goals.map(s=>B.cheb(t,s)*1));
   const d=stepsTo(B,g,goals);const here=d[x.p];const o=B.near[x.p].filter(t=>walk(B,g,t)&&hAt(g,t)<0&&!heroAt(g,t)&&!lit(B,g,t));const best=o.sort((a,b)=>d[a]-d[b]||dist(a)-dist(b))[0];if(best!==undefined&&(d[best]<here)&&dist(x.p)>1)x.p=best}
  x.low=H().some(i=>B.cheb(x.p,g.h[i])<=K.reach)}
 for(const x of [...g.men]){if(x.stun){x.stun--;continue}const S0=H();const adj=S0.filter(i=>B.cheb(x.p,g.h[i])<=1);if(x.up&&adj.length){const hit=adj.find(i=>!stops(B,g,i,x.p));if(hit){fall(B,g,hit,'man');if(g.over)return g;g.men=[];return g}}
  if(adj.length){x.up=true;continue}x.up=false;const d=stepsTo(B,g,S0.map(i=>g.h[i]));const o=B.near[x.p].filter(t=>walk(B,g,t)&&hAt(g,t)<0&&!heroAt(g,t)).sort((a,b)=>d[a]-d[b])[0];if(o!==undefined&&d[o]<d[x.p])x.p=o;x.up=S0.some(i=>B.cheb(x.p,g.h[i])<=1)}
 if(K.men&&g.turn%K.men===0&&g.men.length<2){const s=B.gates.find(s=>hAt(g,s)<0&&!heroAt(g,s)&&Math.min(...H().map(i=>B.cheb(g.h[i],s)))>2);if(s!==undefined)g.men.push({p:s,up:false,stun:0})}
 // more of them
 const T=g.act===1?g.turn-K.first:g.turn-g.lightTurn-K.daze-1;const left=g.act===1||K.endless?99:g.left-g.came;
 const ev=g.act===2&&K.every2||K.every,gr=g.act===2&&K.grow2||K.grow;if(T>=0&&T%ev===0&&left>0&&g.hounds.length<K.cap){const n=Math.min(left,1+Math.floor(T/gr),K.cap-g.hounds.length);let k=g.came;const mine=H().map(i=>g.h[i]);for(let i=0;i<n;i++)for(let j=0;j<B.gates.length;j++){const s=B.gates[(k*3+j)%B.gates.length];if(hAt(g,s)<0&&!heroAt(g,s)&&!lit(B,g,s)&&Math.min(...mine.map(m=>B.cheb(m,s)))>2){g.hounds.push({p:s,low:false,stun:0});g.came++;k++;break}}}
 g.turn++;return g}
function stepsTo(B,g,goals){const d=new Int8Array(N).fill(99),q=[];for(const s of goals){d[s]=0;q.push(s)}for(let k=0;k<q.length;k++)for(const t of B.near[q[k]])if(t>=0&&d[t]===99&&walk(B,g,t)){d[t]=d[q[k]]+1;q.push(t)}return d}
// ---- players ----
const memo=new Map();function toDoor(B){if(memo.has(B))return memo.get(B);const g={act:2,h:[0,-1,-1,-1],hounds:[],holder:0,torch:-1},d=new Int8Array(N).fill(99);d[B.D]=0;const q=[B.D];for(let k=0;k<q.length;k++)for(const t of B.near[q[k]])if(t>=0&&d[t]===99&&!B.solid[t]&&!B.water[t]){d[t]=d[q[k]]+1;q.push(t)}memo.set(B,d);const e=new Int8Array(N).fill(99);e[B.shield]=0;const p=[B.shield];for(let k=0;k<p.length;k++)for(const t of B.near[p[k]])if(t>=0&&e[t]===99&&walk(B,g,t)){e[t]=e[p[k]]+1;p.push(t)}B.toShield=e;return d}
export function value(B,g,o){if(g.over>0)return 1e5-g.turn*20;if(g.over<0)return -1e5+g.turn*5;const d=toDoor(B);let v=0;const t=torchAt(g);
 for(let i=1;i<4;i++){const s=g.h[i];if(g.out>>i&1){v+=90;continue}if(s<0)continue;const L=lit(B,g,s);
  if(g.act===2){if(i===3&&(g.h[1]>=0||g.h[2]>=0))v-=5*Math.max(0,d[s]-4);else if(i===2&&g.h[1]>=0&&g.bow)v-=6*Math.max(1,d[s]-2);else v-=6*(i===1&&!g.shield&&o.shield?B.toShield[s]+8:d[s])}
  else v-=2*Math.max(0,d[s]-5)+(i===1&&!g.shield&&o.shield?3*B.toShield[s]:0);
  for(const x of g.men)if(B.cheb(x.p,s)<=1&&!x.stun)v-=22;if(!L){let near=0;for(const x of g.hounds)if(!x.stun&&B.cheb(x.p,s)<=3)near+=x.low?26:7;v-=near;v-=o.dark??4}
  if(!g.holder&&t>=0)v-=o.fetch??3*Math.min(B.cheb(s,t),4)/2}
 if(B.K.ring){const n=closed(B,g);v-=n>=B.K.ring?60:n===B.K.ring-1?14:0}else if(B.K.brave){const n=g.hounds.filter(x=>x.low&&!x.stun&&t>=0&&B.cheb(x.p,t)<=3).length;const hb=hold(B,g);v-=n>=hb?60:n===hb-1?12:0}if(B.K.burn&&g.holder){let q=9;for(const f of B.fires)q=Math.min(q,B.cheb(f,g.h[g.holder]));v-=Math.max(0,q+2-g.fuel)*8}if(g.shield)v+=o.noS?-400:40;if(g.holder)v+=o.hold??15;if(o.pref&&g.act===2&&(g.holder===o.pref||g.out>>o.pref&1))v+=80;if(g.holder===1&&g.shield&&g.act===2&&g.bow)v-=12;v+=(o.kill??9)*g.took;v-=2*g.hounds.length;if(g.act===2&&!g.bow)v+=60;if(g.act===2)v-=o.fallCost??30;v-=o.passCost??0*g.passes;return v}
const spot=g=>g.h.join()+'|'+g.holder;
export function newbie(B,g,o,R0){let b=[-1e9];for(const m of moves(B,g)){const z=play(B,clone(g),m);let v;if(z.over)v=value(B,z,o);else{const y=enemy(B,clone(z));const bad=y.over<0||y.act!==z.act;v=bad&&R0()>(o.eye??.85)?value(B,z,o):value(B,y,o)}v+=R0()*(o.noise??14)-5*(o.been.get(spot(z))??0)-(m.k==='wait'?6:0);if(v>b[0])b=[v,m]}return b[1]}
export function thinker(B,g,o,R0,n){const W=o.width??8;const turn=(g,m)=>enemy(B,play(B,clone(g),m));const go=(g,n)=>{if(g.over||!n)return value(B,g,o);let b=-1e9;const L=moves(B,g).map(m=>{const z=turn(g,m);return[value(B,z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,W);for(const[,z]of L)b=Math.max(b,go(z,n-1));return b};
 let b=[-1e9];const L=moves(B,g).map(m=>{const z=turn(g,m);return[value(B,z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,W*2);for(const[,z,m]of L){const v=go(z,n-1)+R0()*2-4*(o.been.get(spot(z))??0);if(v>b[0])b=[v,m]}return b[1]}
/** Sits in the light. The one without the torch takes what comes near; nobody walks on. */
export function sitter(B,g,o,R0){let b=[-1e9];const t=torchAt(g);for(const m of moves(B,g)){const z=enemy(B,play(B,clone(g),m));let v=z.over*1e5+(z.act!==g.act?-5e4:0)+300*z.took+R0();for(let i=1;i<4;i++)if(z.h[i]>=0)v+=lit(B,z,z.h[i])?100:0;v+=z.holder===(o.sit??1)?50:z.holder?30:0;if(m.k==='go'&&g.holder===m.i)v-=20;if(v>b[0])b=[v,m]}return b[1]}
export function game(B,o,R0,max=90,each){const g=start(B);o={...o,been:new Map()};const st={hold:[0,0,0,0],most:0,sum:0,n:0,crowd:0,low2:0,litAll:0,kinds:{}};
 while(!g.over&&st.n<max){const m=(o.play??newbie)(B,g,o,R0,o.n);if(o.probe){const M=moves(B,g).filter(x=>x.k!=='wait');const bad=M.filter(x=>{const z=enemy(B,play(B,clone(g),x));return z.over<0||z.act!==g.act}).length;st.bad=(st.bad||0)+bad/M.length;if(bad/M.length>=1/3)st.tight=(st.tight||0)+1}each?.(g,m);st.kinds[m.k]=(st.kinds[m.k]||0)+1;st.hold[g.holder]++;play(B,g,m);enemy(B,g);st.n++;st.most=Math.max(st.most,g.hounds.length);st.sum+=g.hounds.length;if(g.hounds.filter(x=>x.low).length>1)st.low2++;const k=spot(g);o.been.set(k,(o.been.get(k)||0)+1)}
 each?.(g);return Object.assign(st,{g,over:g.over,fall:g.fallAt,act:g.act,took:g.took,passes:g.passes,why:g.why})}
export function many(B,o,N0=100,seed=1,max=90){const R0=rng(seed),S=[];for(let i=0;i<N0;i++)S.push(game(B,o,R0,max));const p=f=>(100*S.filter(f).length/N0).toFixed(0).padStart(3)+'%',a=(f,Q=S)=>Q.length?(Q.reduce((q,s)=>q+f(s),0)/Q.length).toFixed(1):'-',F=S.filter(s=>s.act===2);const hold=[0,1,2,3].map(i=>S.reduce((q,s)=>q+s.hold[i],0)),T=hold.reduce((x,y)=>x+y);
 return `won ${p(s=>s.over>0)} open ${p(s=>!s.over)} fell ${p(s=>s.act===2)} by8 ${p(s=>s.fall<=8)} by14 ${p(s=>s.fall<=14)} sh ${p(s=>s.g.shield)} at ${a(s=>s.fall,F)} (bolt ${p(s=>s.g.fallWhy==='bolt')}) turns ${a(s=>s.n)} took ${a(s=>s.took)} most ${a(s=>s.most)} max ${Math.max(...S.map(s=>s.most))} avg ${a(s=>s.sum/s.n)} 2crouch ${a(s=>100*s.low2/s.n)}% hold none/W/A/Z ${hold.map(x=>(100*x/T).toFixed(0)).join('/')} pass ${a(s=>s.passes)} unsafe ${a(s=>100*(s.bad||0)/s.n)}% tight ${a(s=>100*(s.tight||0)/s.n)}% lostby bolt ${p(s=>s.why==='bolt')}`}

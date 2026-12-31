import { Dungeon as D } from '/home/claude/prismchess/src/quests/frame/engine.js';
export { D };
export const rng=s0=>()=>{s0=s0+0x6D2B79F5|0;let t=Math.imul(s0^s0>>>15,1|s0);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const near=(a,b)=>Math.max(Math.abs((a/11|0)-(b/11|0)),Math.abs(a%11-b%11));
export function value(g,o){
  const e=D.over(g),T=D.tale(g);if(e>0)return 1e5-T.turn*10;if(e<0)return -1e5+T.turn;let v=0;const H=[];
  for(const s of D.cells){const p=g.b[s];if(p&&p<=3)H.push([p,s]);if(p===D.SKE)v-=8;}
  for(let p=1;p<=3;p++)if(g.out>>p&1)v+=60;
  const others=H.some(h=>h[0]!==3);
  for(const [p,s] of H){const to=D.dist[D.DOOR][s];if(p===3&&others){v-=2*Math.max(0,to-5);continue}
    let q=to;D.THINGS.forEach((t,i)=>{if(D.has(g,i)||q!==to)return;
      if(t.is==='shield'&&p===1&&(T.act===1?o.shield1:o.shield2))q=D.dist[t.s][s]+D.dist[D.DOOR][t.s];
      if((t.is==='log'||t.is==='fence')&&T.act===1&&o.log&&p===o.log)q=D.dist[t.s][s]+D.dist[D.DOOR][t.s]});v-=6*q}
  D.THINGS.forEach((t,i)=>{if(D.has(g,i))v+=t.is==='shield'?o.never||o.late&&T.act===1?-900:25:o.nolog?-900:o.log?25:0});
  v+=14*T.took;if(T.act===2&&g.b[D.DOOR]!==D.BOW)v+=40;if(T.act===2)v-=o.fallCost??0;
  if(o.pair)for(let i=0;i<H.length;i++)for(let j=0;j<i;j++)v-=o.pair*Math.max(0,near(H[i][1],H[j][1])-2);
  return v}
const spot=g=>D.cells.filter(s=>g.b[s]&&g.b[s]<=3).map(s=>g.b[s]+':'+s).join();
export function newbie(g,o,R){let b=[-1e9];for(const m of D.moves(g)){const z=D.play(D.clone(g),m),x=D.dec(m);let v=value(z,o)+R()*8;if(!D.over(z)){for(const h of D.threats(z))if(R()<(h===x.to?.97:o.eye??.85))v-=300;for(let i=0;i<D.GUARDS.length;i++)for(const s of D.light(z,i,[]))if(z.b[s]&&z.b[s]<=3&&!z.stun[z.men[i*6]])v-=o.dark??60}
  if(x.kind===D.BURST){v+=D.threats(g).size?120:-20}if(x.kind===D.WAIT)v-=10;v-=5*(o.been.get(spot(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function thinker(g,o,R,n){const full=(g,m)=>{const z=D.play(D.clone(g),m);if(!D.over(z))D.play(z,D.moves(z)[0]);return z};
  const go=(g,n)=>{if(D.over(g)||!n)return value(g,o);let b=-1e9;const L=D.moves(g).map(m=>{const z=full(g,m);return[value(z,o),z]}).sort((a,b)=>b[0]-a[0]).slice(0,o.width??10);for(const [,z] of L)b=Math.max(b,go(z,n-1));return b};
  let b=[-1e9];const L=D.moves(g).map(m=>{const z=full(g,m);return[value(z,o),z,m]}).sort((a,b)=>b[0]-a[0]).slice(0,(o.width??10)*2);
  for(const [,z,m] of L){const v=go(z,n-1)+R()*2-4*(o.been.get(spot(z))??0);if(v>b[0])b=[v,m]}return b[1]}
export function game(Q,o,R,max=90,each){const g=D.start(Q);o={...o,been:new Map()};const st={turns:0};
  while(!D.over(g)&&st.turns<max){const a=D.act(g);const m=o.idle&&a===1?D.moves(g).at(-1):o.n?thinker(g,o,R,o.n):newbie(g,o,R);each?.(g,m);D.play(g,m);st.turns++;
    if(!D.over(g)){const told=[];if(each||a===1){const z=D.clone(g);D.hunt(z,told)}D.play(g,D.moves(g)[0]);if(a===1&&D.act(g)===2){const k=told.findIndex(x=>x[0]==='light');st.why=told[k-1]?.[0];st.fallT=D.tale(g).turn;st.sh1=D.THINGS.findIndex(t=>t.is==='shield')>=0&&D.has(g,D.THINGS.findIndex(t=>t.is==='shield'));st.log1=D.THINGS.some((t,i)=>(t.is==='log'||t.is==='fence')&&D.has(g,i));st.took1=D.tale(g).took}}
    const k=spot(g);o.been.set(k,(o.been.get(k)||0)+1)}
  st.over=D.over(g);st.act=D.act(g);st.g=g;return st}
export function many(Q,o,N=60,seed=1,max){const R=rng(seed),S=[];for(let i=0;i<N;i++)S.push(game(Q,o,R,max));const p=f=>(100*S.filter(f).length/N).toFixed(0).padStart(3)+'%',F=S.filter(s=>s.act===2),a=f=>F.length?(F.reduce((q,s)=>q+f(s),0)/F.length).toFixed(1):'-';
  const w=f=>{const q=F.filter(f);return q.length?(100*q.filter(s=>s.over>0).length/q.length).toFixed(0)+'%('+q.length+')':'-'};
  return `won ${p(s=>s.over>0)} open ${p(s=>!s.over)} | fell ${p(s=>s.act===2)} at ${a(s=>s.fallT)} by5 ${p(s=>s.fallT<=5)} took ${a(s=>s.took1)} turns ${a(s=>s.turns)} | shield ${w(s=>s.sh1&&!s.log1)} log ${w(s=>s.log1&&!s.sh1)} both ${w(s=>s.sh1&&s.log1)} none ${w(s=>!s.sh1&&!s.log1)}`}

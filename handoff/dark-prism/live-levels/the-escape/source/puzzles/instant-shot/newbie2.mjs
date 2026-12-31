// node newbie.mjs level games eye '{"pace":1}' : a first-time player on the real quest. eye 0: sees only the light on the board now. eye 1: also thinks one guard turn ahead.
// CARE=1: a careful beginner who fears every light. Without it: a careless one, who only runs once a guard is close.
// Says how often he wins, and how often he gets away from the guard who comes to his cell door.
import fs from 'fs';const [lv,N,eye,o='{}']=process.argv.slice(2);const over=JSON.parse(o);process.env.LIB='1';process.argv[2]='1';const {engine}=await import('./solve.mjs');const D=await engine();
const f='/tmp/dn'+process.pid+'.mjs';fs.copyFileSync(process.env.QUESTS||'/tmp/pc/esc/src/quests/frame/dungeons.js',f);const {DUNGEONS}=await import(f);fs.unlinkSync(f);const Q0=DUNGEONS.find(q=>q.id==='the-escape');
const {map,guards,...rest}=over;const base={easy:{},...Q0.levels}[lv]??{};const Q={...Q0,levels:{...Q0.levels,[lv]:{...base,...rest,...(map?{map}:{}),...(guards?{guards}:{})}}};
let s0=+(process.env.SEED||7);const R=()=>{s0=s0+0x6D2B79F5|0;let t=Math.imul(s0^s0>>>15,1|s0);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const S={win:0,lost:0,first:0,firstLost:0,turns:0,stuck:0,wait:0,shot:0,aimed:0};
const heroes=g=>D.cells.filter(s=>g.b[s]&&g.b[s]<=3);const seeing=(g,i)=>g.men[i*6]>=0&&(g.men[i*6+2]===D.NOTICED||g.men[i*6+2]===D.CHASE);
for(let n=0;n<+N;n++){const g=D.start(Q,lv),T=D.THINGS,W=(r,c)=>r*D.WIDE+c;const ix=k=>T.findIndex(t=>t.is===k);const [B,L,X,K,C]=['bar','lock','sword','key','cell'].map(ix);const swordFirst=R()<.5;const idle=process.env.IDLE?R()*9|0:0;let idled=0,pried=-1,after=-1,safe=false,h=0,res=0;const been=new Map();
 while(h++<120){
  const lit=new Set();D.GUARDS.forEach((_,i)=>{if(g.men[i*6]>=0)for(const t of D.light(g,i))lit.add(t)});
  const beamed=new Set();D.GUARDS.forEach((w,i)=>{if(w.beam&&g.men[i*6]>=0)for(const t of D.light(g,i))beamed.add(t)});const goal=p=>{if(!D.has(g,B))return T[B].s;if(!D.has(g,L))return T[L].s;const order=swordFirst?[X,K,C]:[K,C,X];if(p===2)return (D.has(g,X)&&D.has(g,C))?D.DOOR:-1;for(const i of order)if(!D.has(g,i))return T[i].s;return D.DOOR};
  let best=[-1e9,null];for(const m of D.moves(g)){const z=D.play(D.clone(g),m);let v=0;const o=D.over(z);if(o>0)v+=1e4;
   for(const s of heroes(z)){const p=z.b[s],t=goal(p);let near=99;D.GUARDS.forEach((_,i)=>{const q=z.men[i*6];if(q<0)return;const d=D.dist[s][q];if(seeing(z,i)&&!z.men[i*6+3]&&z.men[i*6+5]===s&&D.GUARDS[i].p!==D.BOW)near=Math.min(near,d);if(d<=1)v-=25});
    if(t>=0)v-=4*D.dist[s][t];if(lit.has(s))v-=30;if(process.env.FEAR&&beamed.has(s))v-=200;if(near<99)v+=process.env.CARE?-6*(7-Math.min(near,6)):6*Math.min(near,6)}
   if(z.got!==g.got)v+=20;for(const q of [g])for(let i=0;i<D.GUARDS.length;i++)if(g.men[i*6]>=0&&z.men[i*6]<0)v+=8;
   if(+eye&&!o){D.play(z,D.moves(z)[0]);if(D.over(z)<0)v-=400;D.GUARDS.forEach((_,i)=>{if(seeing(z,i)&&!z.men[i*6+3])v-=15})}
   v-=3*(been.get(D.key(z))||0);v+=R()*3;if(v>best[0])best=[v,m]}
  if(D.has(g,B)&&!D.has(g,L)&&idled<idle){idled++;const w=D.moves(g).find(m=>(m>>21&3)===D.WAIT);if(w!==undefined)best=[0,w]}const had=D.has(g,L);D.play(g,best[1]);if(!had&&D.has(g,L)){pried=h;after=D.GUARDS.findIndex((_,i)=>seeing(g,i))}
  {const k=D.key(g);been.set(k,(been.get(k)||0)+1)}
  if(res=D.over(g))break;const told=[];D.rounds(D.clone(g),told);const shot=told.some(t=>t[3]===2);D.GUARDS.forEach((w,i)=>{if(w.p===D.BOW&&g.men[i*6+2]===D.NOTICED)S.aimed++});D.play(g,D.moves(g)[0]);if(shot&&D.over(g)<0)S.shot++;if(pried>0&&!safe&&!seeing(g,after)&&D.over(g)===0)safe=true;if(res=D.over(g))break}
 S.turns+=h;if(res>0)S.win++;else if(res<0){S.lost++;if(pried>0&&!safe)S.firstLost++}else S.stuck++;}
const p=x=>(100*x/N).toFixed(0).padStart(3)+'%';console.log(lv.padEnd(6),'eye',eye,'won',p(S.win),'caught',p(S.lost),'by the first guard',p(S.firstLost),'shot',p(S.shot),'aimed at a game',(S.aimed/N).toFixed(1),'gave up',p(S.stuck),'turns',(S.turns/N).toFixed(0),o);

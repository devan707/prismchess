// node try.mjs level secs depth '{"quits":2}' : practice games on the real quest file with changes, and what the guards do in them
import fs from 'fs';process.env.LIB='1';const lv=process.argv[2],secs=+process.argv[3],depth=+process.argv[4],over=JSON.parse(process.argv[5]||'{}');process.argv[2]='1';const {D}=await import('./gen.mjs');
const f='/tmp/dg'+process.pid+'.mjs';fs.copyFileSync('/home/claude/devan707/prismchess/src/quests/frame/dungeons.js',f);const {DUNGEONS}=await import(f);fs.unlinkSync(f);const Q0=DUNGEONS.find(q=>q.id==='the-escape');
const bw=over.bw;delete over.bw;const G2=gs=>bw?gs.map(g=>g.is==='x'?{...g,beam:1,walk:gs.filter(a=>a.is==='x').length>1?(g===gs[0]?[[1,3],[1,4]]:[[1,5],[1,6]]):bw,look:[4]}:g):gs;const Q={...Q0,guards:G2(Q0.guards),...over,levels:Object.fromEntries(Object.entries({easy:{},...Q0.levels}).map(([k,v])=>[k,{...v,...(v.guards?{guards:G2(v.guards)}:{}),...over}]))};
const n={G:0,W:0,L:0,T:0,see:0,look:0,xsee:0,shots:0,takes:0,xDead:0,sDead:0,near:0};const len=[];const end=Date.now()+secs*1000;
while(Date.now()<end){const g=D.start(Q,lv),seen=new Map(),G=D.GUARDS;let o=0,h=0;const run=new Array(G.length).fill(0);
 while(h++<60){const p=D.think(g,{depth,slack:30,avoid:seen});if(!p)break;const a0=G.map((_,i)=>g.men[i*6]);D.play(g,p.move);G.forEach((w,i)=>{if(g.men[i*6]<0&&a0[i]>=0)n[w.p===D.BOW?'xDead':'sDead']++});n.T++;if(o=D.over(g))break;
  let any=0;G.forEach((w,i)=>{if(g.men[i*6]<0)return;const m=g.men[i*6+2];if(m===1||m===2){any=1;n[g.men[i*6+3]?'look':w.p===D.BOW?'xsee':'see']++;run[i]++}else if(run[i]){len.push(run[i]);run[i]=0}});n.near+=any;
  const t=[];D.rounds(D.clone(g),t);for(const q of t){if(q[3]===1)n.takes++;if(q[3]===2)n.shots++}
  D.play(g,D.moves(g)[0]);if(o=D.over(g))break;const k=D.key(g);seen.set(k,(seen.get(k)||0)+1)}
 n.G++;if(o>0)n.W++;if(o<0)n.L++}
len.sort((a,b)=>a-b);const p=x=>(100*x).toFixed(0)+'%';
console.log(lv,'d'+depth,process.argv[5]||'','| games',n.G,'won',p(n.W/n.G),'caught',p(n.L/n.G),'turns',(n.T/n.G).toFixed(0),'| somebody after you',p(n.near/n.T),'| chase mid',len[len.length>>1],'p90',len[len.length*.9|0],'| takes',n.takes,'shots',n.shots,'| beaten/game',(n.sDead/n.G).toFixed(1),'x',(n.xDead/n.G).toFixed(1));

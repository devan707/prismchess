import fs from 'fs';process.env.LIB='1';const lv=process.argv[2],secs=+process.argv[3],depth=+process.argv[4];process.argv[2]='1';const {D}=await import('./gen.mjs');
fs.copyFileSync('/home/claude/devan707/prismchess/src/quests/frame/dungeons.js','/tmp/dg'+process.pid+'.mjs');const {DUNGEONS}=await import('/tmp/dg'+process.pid+'.mjs');const Q=DUNGEONS.find(q=>q.id==='the-escape');
const n={games:0,won:0,lost:0,turns:0,chaseS:0,chaseX:0,noticeS:0,noticeX:0,shots:0,takes:0,xDead:0,sDead:0,len:[]};const end=Date.now()+secs*1000;
while(Date.now()<end){const g=D.start(Q,lv),seen=new Map(),G=D.GUARDS;let o=0,h=0;const run=new Array(G.length).fill(0);const mode=()=>G.map((_,i)=>g.men[i*5]<0?-1:g.men[i*5+2]);
 while(h++<60){const p=D.think(g,{depth,slack:60,avoid:seen});if(!p)break;const m0=mode();D.play(g,p.move);const m1=mode();
  m1.forEach((m,i)=>{const x=G[i].p===D.BOW;if(m===-1&&m0[i]!==-1)n[x?'xDead':'sDead']++;if(m===D.NOTICED&&m0[i]!==D.NOTICED)n[x?'noticeX':'noticeS']++;if(m===D.CHASE){n[x?'chaseX':'chaseS']++}});n.turns++;
  if(o=D.over(g))break;const t=[];D.rounds(D.clone(g),t);for(const q of t){if(q[3]===1)n.takes++;if(q[3]===2)n.shots++}
  const a=D.moves(g)[0];D.play(g,a);mode().forEach((m,i)=>{if(m===D.CHASE)run[i]++;else if(run[i]){n.len.push(run[i]);run[i]=0}});if(o=D.over(g))break;const k=D.key(g);seen.set(k,(seen.get(k)||0)+1)}
 n.games++;if(o>0)n.won++;if(o<0)n.lost++}
n.len.sort((a,b)=>a-b);n.chaseLenMid=n.len[n.len.length>>1];n.chaseLenMax=n.len.at(-1);delete n.len;console.log(lv,'depth',depth,JSON.stringify(n));

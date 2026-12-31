// node newbie.mjs MAP fuel games slip : players who know the idea (hide, wait, shoot, run) but slip, react late and pick their own moment to shoot
import {D,rng} from './real.mjs';import {quest} from './solve.mjs';import {MAPS} from './maps.mjs';
const [,,n,f,N='200',slip='.15',see='.7']=process.argv,q=quest(MAPS[n],+f),o=77,P=o+6*7+4,nx=o+3;
const res={win:0,hound:0,dark:0,other:0},by={},R=rng(7);
const men=g=>{const l=[];for(let i=0;i<g.tale[1];i++)if(g.pack[i*2+1]&2)l.push(g.pack[i*2]);return l},hounds=g=>{const l=[];for(let i=0;i<g.tale[1];i++)if(!(g.pack[i*2+1]&2))l.push([g.pack[i*2],g.pack[i*2+1]&1]);return l};
for(let k=0;k<+N;k++){const g=D.start(q);const nerve=1+Math.floor(R()*4);let shot=0,t=0,end='';
 while(t<+f+5){t++;const L=D.moves(g).map(m=>[m,D.dec(m)]),W=D.cells.find(s=>g.b[s]===1),A=D.cells.find(s=>g.b[s]===2),mv=(p,score)=>{let b=null,v=1e9;for(const [m,d] of L)if(d.from===p&&d.kind===D.MOVE&&(d.to!==p||d.mid!==127)){const x=score(d.to)+R()*.6;if(x<v){v=x;b=m}}return b};
  let m=null;const kill=L.filter(([m,d])=>(d.from===W||d.from===A)&&g.b[d.to]===15&&!men(g).includes(d.to)&&d.kind!==D.LIFT);const low=hounds(g).filter(h=>h[1]);
  if(R()<+slip)m=L[Math.floor(R()*L.length)][0];
  else if(kill.length&&R()<+see){const c=kill.find(([m,d])=>low.some(h=>h[0]===d.to))??kill[0];m=c[0]}
  else if(!shot){const s=L.find(([m,d])=>d.kind===D.SHOOT&&g.fire[d.to]===201);
   if(D.lamp(g,2)<=0&&D.lamp(g,1)<=0)m=mv(A,s=>D.dist[o+8*7+3][s]);
   else if(A!==P)m=mv(A,s=>D.dist[P][s]);
   else if(s&&men(g).filter(x=>g.fire[x]===201).length>=nerve){m=s[0];shot=t}
   else if(W%7!==2)m=mv(W,s=>(s%7===2?0:3)+Math.abs(s/7-(o/7+9))*.3);else m=L.at(-1)[0]}
  else{const left=D.cells.some(s=>D.burning(g,s)),w=mv(W,s=>D.dist[nx][s]);m=D.torch(g,nx)>=0&&W>=0&&D.dist[nx][W]>0&&w!==null&&(R()<.75||left)?w:mv(A,s=>D.dist[nx][s])}
  if(m==null)m=L.at(-1)[0];
  D.play(g,m);if(D.over(g)){end='other';break}
  if(D.torch(g,nx)<0){end='win';break}
  D.play(g,D.moves(g)[0]);if(D.over(g)){end='hound';break}
  if(D.lamp(g,1)<=0&&D.lamp(g,2)<=0&&t>4){end='dark';break}}
 res[end||'dark']++;(by[shot||'none']??=[0,0])[1]++;if(end==='win')by[shot||'none'][0]++}
console.log(n,f,'slip',slip,JSON.stringify(res),'shot turn wins/tries',Object.entries(by).map(([k,v])=>k+':'+v.join('/')).join(' '));

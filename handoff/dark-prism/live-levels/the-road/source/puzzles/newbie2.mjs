// node newbie2.mjs MAP fuel games slip see : players who know the plan of the dead end (hero over first and fights, she follows, burns, crosses, waits, shoots, runs) but slip, miss hounds and pick their own moment to shoot
import {D,rng} from './real.mjs';import {quest} from './solve.mjs';import {MAPS} from './maps.mjs';
const [,,n,f,N='200',slip='.1',see='.8',burn='1']=process.argv,q=quest(MAPS[n],+f),o=77,at=(r,c)=>o+r*7+c,P=at(7,5),nx=at(0,2),B1=at(10,1);
const res={win:0,lost:0,dark:0},by={},why={},R=rng(7);
const list=(g,k)=>{const l=[];for(let i=0;i<g.tale[1];i++)if(!!(g.pack[i*2+1]&2)===k)l.push([g.pack[i*2],g.pack[i*2+1]&1]);return l};
for(let k=0;k<+N;k++){const g=D.start(q),nerve=1+Math.floor(R()*3);let shot=0,t=0,end='',stage='cross';
 while(t<+f+5){t++;const L=D.moves(g).map(m=>[m,D.dec(m)]),W=D.cells.find(s=>g.b[s]===1),A=D.cells.find(s=>g.b[s]===2);
  const mv=(p,sc)=>{let b=null,v=1e9;for(const [m,d] of L)if(d.from===p&&d.kind===D.MOVE){let x=sc(d.to)+R()*.6;if(R()<+see){const z=D.play(D.clone(g),m);if(!D.over(z)){D.play(z,D.moves(z)[0]);if(D.over(z)<0)x+=50}else if(D.over(z)<0)x+=50}if(x<v){v=x;b=m}}return v<40||b?b:null};
  const lost=m=>{const z=D.play(D.clone(g),m);if(D.over(z))return D.over(z)<0;D.play(z,D.moves(z)[0]);return D.over(z)<0};
  const up=s=>s<B1-1,men=list(g,true),hs=list(g,false),low=hs.filter(h=>h[1]);let m=null;
  const kill=L.filter(([m,d])=>(d.from===W||d.from===A)&&g.b[d.to]===15&&!men.some(x=>x[0]===d.to)&&d.kind!==D.LIFT&&!(R()<+see&&lost(m)));
  const canburn=L.find(([m,d])=>D.kindles(g,m)&&d.to===B1);
  if(R()<+slip)m=L[Math.floor(R()*L.length)][0];
  else if(kill.length&&R()<+see&&(hs.some(h=>up(h[0]))&&kill.some(([m,d])=>up(d.to))||low.length)){const c=kill.find(([m,d])=>low.some(h=>h[0]===d.to))??kill.find(([m,d])=>up(d.to))??kill[0];m=c[0]}
  else if(!shot){const s=L.find(([m,d])=>d.kind===D.SHOOT&&g.fire[d.to]===201);const lampA=D.lamp(g,2)>0,lampW=D.lamp(g,1)>0;
   if(!lampA&&!lampW)m=mv(A,s=>D.dist[at(11,2)][s]);
   else if(!up(W)&&lampA)m=mv(W,s=>D.dist[at(9,1)][s]);
   else if(!up(A)||A===B1)m=mv(A,s=>D.dist[at(9,2)][s]);
   else if(canburn&&+burn&&up(W))m=canburn[0];
   else if(+burn&&g.fire[B1]===202&&lampA&&up(W))m=mv(A,s=>D.dist[at(9,2)][s]);
   else if(A!==P)m=mv(A,s=>D.dist[P][s]);
   else if(s&&men.filter(x=>g.fire[x[0]]===201).length>=nerve){m=s[0];shot=t}
   else if(W%7!==2||(W-o)/7>10)m=mv(W,s=>(s%7===2?0:3)+Math.abs((s-o)/7-8)*.3);else m=L.at(-1)[0]}
  else{const left=D.cells.some(s=>D.burning(g,s)&&s%7===2);const a=mv(A,s=>D.dist[nx][s]);m=left&&D.dist[nx][A]<=8?L.at(-1)[0]:a}
  if(m==null)m=L.at(-1)[0];
  D.play(g,m);if(D.over(g)){end='lost';break}if(D.torch(g,nx)<0){end='win';break}
  D.play(g,D.moves(g)[0]);if(D.over(g)){end='lost';break}
  if(D.lamp(g,1)<=0&&D.lamp(g,2)<=0&&t>4){end='dark';break}}
 res[end||'dark']++;if(end!=='win'){const w=end+(shot?' after the shot':g.fire[B1]===202?' before the burn':' waiting');why[w]=(why[w]??0)+1}(by[shot||'none']??=[0,0])[1]++;if(end==='win')by[shot||'none'][0]++}
console.log(n,'light',f,'slip',slip,'see',see,'burn',burn,JSON.stringify(res),JSON.stringify(why),'shot',Object.entries(by).map(([k,v])=>k+':'+v.join('/')).join(' '));

// part 2: somebody who knows the trick but slips. Plays the solver's line; on a slip he makes some other move that doesn't lose at once, then thinks again. node fbot.mjs MAP opts slip games beam seed
import {D,rng} from './real.mjs';import * as B from './brush.mjs';
const[,,n,oj,slip='.1',N='20',beam='100',seed='1']=process.argv,o=JSON.parse(oj),m=B.M[n],r=rng(+seed*101+7),NEXT=77+m[0].indexOf('u'),heroes=g=>D.cells.filter(s=>g.b[s]&&g.b[s]<=2).length,T0=Date.now();
const plan=(g0,o0)=>{const w=Object.values(B.solve(m,{...o,...(g0?{g0,o0}:{})},+beam).wins).sort((a,b)=>a.t-b.t)[0];if(!w)return null;const l=[];let x={p:w.w.p,m:w.w.m,o:null};while(x?.p){l.unshift({m:x.m,o:x.o});x=x.p}return l};
const first=plan();if(!first){console.log(n,'no line');process.exit()}let win=0,n0=0,slips=0,ls=[],T=[];
for(let k=0;k<+N&&Date.now()-T0<(+process.env.SECS||50)*1000;k++){const g=D.start(B.quest(m,o));let l=[...first],lit='',t=0,ok=0,s0=0;
 while(t++<45&&l?.length){const st=l.shift();let mv=st.m,slipd=0;
  if(r()<+slip){const L=D.moves(g).filter(q=>{const d=D.dec(q);if(q===st.m||d.kind===D.SHOOT||D.kindles(g,q))return false;const z=D.clone(g);D.play(z,q);if(D.over(z))return false;D.play(z,D.moves(z)[0]);return!D.over(z)&&heroes(z)===2});if(L.length){mv=L[L.length*r()|0];slipd=1;s0++}}
  if(!slipd&&st.o)lit=st.o;D.play(g,mv);if(D.over(g))break;if(!l.length&&!slipd){ok=1;break}D.play(g,D.moves(g)[0]);if(D.over(g)||heroes(g)<2)break;if(slipd)l=plan(D.clone(g),lit)}
 n0++;slips+=s0;if(ok){win++;T.push(t)}}
T.sort((a,b)=>a-b);console.log(n,oj,'slip',slip,'line',first.length,'won',win+'/'+n0,'slips a game',(slips/n0).toFixed(1),'turns',T[T.length>>1]);

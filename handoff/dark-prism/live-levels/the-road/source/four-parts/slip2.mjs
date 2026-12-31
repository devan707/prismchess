// somebody who knows the trick in part 2 but slips. node slip2.mjs slip games beam seed ; NOW=1: never burns the bridge
import {D,at,sq,H,rng} from './base.mjs';import {solve,line} from './solve2.mjs';
const [,,slip='.1',N='20',beam='150',seed='1']=process.argv,r=rng(+seed*77+3),T0=Date.now(),L=+(process.env.SECS??50)*1000;let win=0,n=0,sl=0,noline=0;const T=[];
const plan=(g,o,b)=>{const w=Object.values(solve(g,b,{shots:4,stop:0,max:30,o0:o})).sort((a,b)=>a.t-b.t)[0];return w?[...line(w.w.p),w.w.m]:null};
process.env.SECS='20';const g0=()=>at(1,sq(41,3),sq(40,4));let first=null;for(const b of [400,700,1000]){first=plan(g0(),'',b);if(first)break}if(!first){console.log('no first line');process.exit()}
while(n<+N&&Date.now()-T0<L){const g=g0();let l=[...first],t=0,ok=0;process.env.SECS='8';while(t++<45&&l?.length){let m=l.shift(),s=0;if(r()<+slip){const o=D.moves(g).filter(q=>{const d=D.dec(q);if(q===m||d.kind===D.SHOOT||D.kindles(g,q))return false;const z=D.play(D.clone(g),q);if(D.over(z))return false;D.play(z,D.moves(z)[0]);return !D.over(z)});if(o.length){m=o[r()*o.length|0];s=1;sl++}}
 D.play(g,m);const got=D.torch(g,sq(28,3))<0;D.play(g,D.moves(g)[0]);if(D.over(g))break;if(got){ok=1;break}if(s){l=plan(D.clone(g),'',+beam);if(!l)noline++}}n++;if(ok){win++;T.push(t)}}
T.sort((a,b)=>a-b);console.log(process.env.O??'',process.env.NOW?'never burns the bridge':'','slip',slip,'line',first.length,'won',win+'/'+n,'slips',(sl/n).toFixed(1),'no way left',noline,'turns',T[T.length>>1]);

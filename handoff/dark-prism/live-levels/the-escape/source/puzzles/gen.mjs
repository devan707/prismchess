// node gen.mjs seed guards bows seconds relief : tries made-up puzzles, prints the lively ones that can be solved both ways without a fight
import fs from 'fs';import {engine,solve} from './solve.mjs';const D=await engine();const [seed,G,X,secs,relief='8',out='']=process.argv.slice(2);let x0=+seed*7919+13;const R=()=>{x0=Math.imul(x0^x0>>>15,2246822519)+0x9e3779b9|0;let y=x0;y^=y>>>16;y=Math.imul(y,0x45d9f3b);y^=y>>>16;return (y>>>0)/4294967296},pick=a=>a[R()*a.length|0];
const base=JSON.parse(fs.readFileSync('L2.json'));
const rounds=()=>{const a=2+(R()*7|0),b=Math.min(10,a+2+(R()*4|0)),k=R();if(k<.25)return [[a+1,3],[a+1,6]];if(k<.4)return [[a+1,6],[a+1,3]];if(k<.6){const c=pick([3,4,5,6]);return R()<.5?[[a,c],[b,c]]:[[b,c],[a,c]]}
 if(k<.85){const c1=pick([3,4]),c2=pick([5,6]),L=[[a,c1],[a,c2],[b,c2],[b,c1]];if(R()<.5)L.reverse();const s=R()*4|0;const M=[...L.slice(s),...L.slice(0,s)];return [...M,M[0]]}
 const row=pick([4,6,8]),left=R()<.5;return left?[[row,1],[row,5]]:[[row,8],[row,4]]};
export const lively=(q0,secs,{first,calm,depth=5}={},lv)=>{const S={t:0,quiet:0,walk:0,risk:0,chase:0,two:0},W=[];let N=0,win=0,lost=0,cp=0,sw=0;const end=Date.now()+secs*1000;const T=q0.things,iS=T.findIndex(t=>t.arms),iA=T.findIndex(t=>t.frees),iK=T.findIndex(t=>t.is==='key');
 D.FORCE.f=first==='archer'?(got,i)=>i===iS&&!(got>>iA&1):first==='sword'?(got,i)=>(i===iA||i===iK)&&!(got>>iS&1):null;const q={...q0};
 const al=g=>{let c=0;for(let i=0;i<D.GUARDS.length;i++)if(g.men[i*6]>=0&&(g.men[i*6+2]===1||g.men[i*6+2]===2))c++;return c},men=g=>{let c=0;for(let i=0;i<D.GUARDS.length;i++)if(g.men[i*6]>=0)c++;return c};
 while(Date.now()<end){const g=D.start(q,lv),seen=new Map();let o=0,h=0;while(h<60){const a0=al(g);let bad=0;for(const m of D.moves(g)){const z=D.play(D.clone(g),m);if(al(z)>a0){bad=1;break}if(!D.over(z)){D.play(z,D.moves(z)[0]);if(D.over(z)<0){bad=1;break}}}
  const skip=(calm||first)?m=>{const d=D.dec(m);if(calm&&(d.kind!==3&&g.b[d.to]>3||d.mid>=0&&g.b[d.mid]>3))return true;if(first==='archer'&&d.to===D.THINGS[iS].s&&!D.has(g,iA))return true;return first==='sword'&&(d.to===D.THINGS[iK].s||d.to===D.THINGS[iA].s)&&!D.has(g,iS)}:null;
  const p=D.think(g,{depth,slack:30,avoid:seen,skip});if(!p)break;S.t++;h++;if(a0)S.chase++;if(bad)S.risk++;if(g.b.includes(1)&&g.b.includes(2))S.two++;const quiet=!a0&&!bad;if(quiet)S.quiet++;const got=g.got,m0=men(g);D.play(g,p.move);if(men(g)<m0)cp++;else if(quiet&&got===g.got)S.walk++;if(o=D.over(g))break;D.play(g,D.moves(g)[0]);if(o=D.over(g))break;const k=D.key(g);seen.set(k,(seen.get(k)||0)+1)}N++;if(o>0){win++;W.push(h)}if(o<0)lost++}
 D.FORCE.f=null;const pc=v=>Math.round(v/S.t*100);W.sort((a,b)=>a-b);return {N,win:Math.round(win/N*100),lost,turns:W[W.length>>1]??0,quiet:pc(S.quiet),walk:pc(S.walk),risk:pc(S.risk),chase:pc(S.chase),two:pc(S.two),beaten:+(cp/N).toFixed(1)}};
if(process.env.LIB!=='1'){const end=Date.now()+secs*1000;let tried=0,clash=0,un=0;
while(Date.now()<end){tried++;const its=[[3,1],[5,1],[4,1]],cellR=[[8,8],[7,8],[9,8],[10,8],[5,8],[3,8],[7,1],[8,1]];
 const w=pick([[3,1],[5,1],[6,1],[1,1],[3,8],[7,1]]),k=pick([4,6,8,10,2]);let y;do y=pick([[9,8],[10,8],[7,8],[5,8],[3,8],[7,1],[8,1],[5,1]]);while(y+''===w+''||(k===(y[0]+1&~1)&&y[1]>4)||(y[1]===w[1]&&(y[0]+1>>1)===(w[0]+1>>1)));if(w[1]>4&&k===(w[0]+1&~1))continue;
 const m=[[...' ###D####  ']];for(let i=0;i<10;i++)m.push([...' ........  ']);const put=(c,[r,q])=>m[r][q]=c;put('W',[10,1]);put('b',[9,1]);put('l',[10,2]);put('w',w);put('y',y);put('k',[k,7]);put('c',[k,8]);
 const guards=[];const bows=[[[1,4],4],[[1,5],4],[[1,3],4],[[6,6],6],[[5,3],2]];const used=new Set();for(let i=0;i<+X;i++){let b;do b=i?pick(bows):bows[R()*3|0];while(used.has(b));used.add(b);guards.push({is:'x',walk:[b[0]],look:[b[1]]})}while(guards.length<+G)guards.push({is:'s',walk:rounds()});
 const q={...base,map:m.map(r=>r.join('')),guards,quits:2,relief:+relief,shields:'s'};
 let ok=true;try{const g=D.start(q);const at=new Set(D.GUARDS.map(g=>g.walk[0]));if(at.size<guards.length||D.GUARDS.some(z=>z.walk.some(s=>D.THINGS.some(t=>t.s===s||t.cell===s))))ok=false;for(let t=0;ok&&t<60;t++){const b4=D.GUARDS.map((_,i)=>g.men[i*6]);D.rounds(g);if(D.GUARDS.some((z,i)=>z.p===4&&g.men[i*6]===b4[i]))ok=false}}catch(e){ok=false}if(!ok){clash++;continue}
 const as=lively(q,2.5,{first:'archer',calm:1});if(!as.win){un++;continue}const ss=lively(q,2.5,{first:'sword',calm:1});if(!ss.win){un++;continue}
 const af=lively(q,2,{first:'archer'}),sf=lively(q,2,{first:'sword'}),L=lively(q,3);const r={archer:as.win+'% in '+as.turns,sword:ss.win+'% in '+ss.turns,'archer, fights':af.win+'% in '+af.turns,'sword, fights':sf.win+'% in '+sf.turns,free:L.win+'% in '+L.turns,quiet:L.quiet,walk:L.walk,chase:L.chase,two:L.two,beaten:L.beaten};console.log(JSON.stringify(r));fs.appendFileSync('gen-'+G+'-'+X+'.jsonl',JSON.stringify({r,q})+'\n')}
console.log('seed',seed,'tried',tried,'guards in each other\'s way',clash,'not solved in time',un);
}
export {D};

// Every stage by itself, from torch to torch, with the same two players. node stage.mjs stage ; O=overrides, SECS
// careful: looks one turn ahead and slips now and then. thinker: looks three turns ahead, no slips.
import {D,at,sq,R,C,gap,rng,H} from './base.mjs';import {step} from './bot.mjs';import {brush} from './brush.mjs';import {after,defend} from './guard.mjs';
const [,,st]=process.argv,S=(+process.env.SECS||24)*1000,r=rng(+(process.env.SEED??7)),NEXT=sq(28,3),reply=g=>D.play(g,D.moves(g)[0]);
const slipmove=g=>{const X=D.moves(g).filter(q=>{const d=D.dec(q);return !(d.kind===D.SHOOT&&g.fire[d.to]>=200)&&!D.kindles(g,q)&&!D.over(D.play(D.clone(g),q))});return X[r()*X.length|0]};
const walk=(goal,slip,see)=>(g,m)=>step(g,m,r,slip,see);
const starts={};const P={
 walk1:{begin:()=>at(0),ok:g=>D.part(g)>=1},walk2:{begin:()=>made(1),ok:g=>D.part(g)>=2},walk3:{begin:()=>made(2),ok:g=>D.part(g)>=3},
 brush:{begin:()=>at(1,sq(44,2),sq(43,3)),ok:g=>D.torch(g,NEXT)<0&&Math.max(...H(g).map(s=>D.dist[NEXT][s]))<=3},
 men:{begin:()=>at(2,sq(29,3),sq(29,4)),ok:g=>D.part(g)===5&&!D.men(g).length},
 corridor:{begin:()=>cor(),ok:g=>D.part(g)>=6},
 stand:{begin:()=>{const g=at(4,sq(6,3),sq(6,4),0,1);g.tale[15]=5;g.tale[9]|=1<<D.TORCHES.indexOf(sq(5,3));D.play(g,D.moves(g).find(m=>{const d=D.dec(m);return d.from===sq(6,3)&&d.to===sq(5,3)&&d.mid<0}));reply(g);return g},ok:g=>D.over(g)>0||D.act(g)>1}};
function made(n){for(let k=0;k<400;k++){const g=at(0),m={};let t=0;while(t++<60&&D.part(g)<n){D.play(g,step(g,m,r,0,1));if(D.over(g))break;reply(g);if(D.over(g))break}if(!D.over(g)&&D.part(g)>=n)return g}}
function cor(){for(let k=0;k<400;k++){const g=at(2,sq(29,3),sq(29,4)),m={};let t=0;while(t++<60){D.play(g,step(g,m,r,0,1));if(D.over(g))break;reply(g);if(D.over(g))break;if(P.men.ok(g))return g}}}
const move={careful:(g,m)=>st==='brush'?(r()<.03?slipmove(g):brush(g,r,3,14)):st==='corridor'?after(g,{slip:.03,see:.95},r):step(g,m,r,.03,.95),thinker:(g,m)=>st==='brush'?brush(g,r,4,22):st==='corridor'?after(g,{slip:0,see:1},r):step(g,m,r,0,1)};
const T0=Date.now(),out=[];for(const who of ['careful','thinker']){let n=0,w=0,t0=0;const T1=Date.now();while(Date.now()-T1<S/2&&n<150){n++;const g=P[st].begin();const m={need:process.env.NEED?+process.env.NEED:undefined,shot:st==='corridor'?1:undefined};let t=0;while(t++<70){const q=move[who](g,m);D.play(g,q);if(D.over(g)<0)break;if(P[st].ok(g)){w++;t0+=t;break}reply(g);if(D.over(g)<0)break;if(P[st].ok(g)){w++;t0+=t;break}}}out.push(`${who} ${Math.round(100*w/n)}% (${n}) ${Math.round(t0/(w||1))}t`)}
console.log((process.env.TAG??'').padEnd(12),st.padEnd(9),out.join(' | '))

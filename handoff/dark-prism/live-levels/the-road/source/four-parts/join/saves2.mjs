// Every spot you can go back to, over many careless games: is somebody missing there, and how many are doomed? node saves.mjs seed
import {D,at,sq,rng,H,Q} from './base.mjs';import {step} from './bot.mjs';import {brush} from './brush.mjs';
const r=rng(+process.argv[2]*77+3),T0=Date.now(),n={},over={},doom={},ms=[];let games=0,good=0,bad=0;
const hope=(g,k)=>{if(D.over(g))return D.over(g)>0;if(!k)return true;for(const m of D.moves(g)){const z=D.play(D.clone(g),m);if(D.over(z)<0)continue;if(D.over(z)>0)return true;D.play(z,D.moves(z)[0]);if(hope(z,k-1))return true}return false};
const starts=[()=>at(0),()=>at(0),()=>at(1,sq(44,2+(r()*2|0)),sq(43,3)),()=>at(2,sq(29,3),sq(29,4)),()=>at(2,sq(29,3),sq(29,4))];
while(Date.now()-T0<45000){const g=at(0),m={},all=[];let t=0,p=D.part(g);const slip=r()*.5;while(t++<40){const X=D.moves(g),q=r()<slip?X[r()*X.length|0]:p===3?brush(g,r,2,8):step(g,m,r,0,.8);D.play(g,q);all.push(q);if(D.over(g))break;all.push(D.moves(g)[0]);D.play(g,all.at(-1));const now=D.part(g);
 if(now!==p){p=now;if(Q.hunt.parts[p].torch!==undefined){n[p]=(n[p]??0)+1;if(D.over(g)<0)over[p]=(over[p]??0)+1;else{const t1=performance.now();for(const k of [1,2,3])if(!hope(g,k)){(doom[p]??={})[k]=(doom[p][k]??0)+1;break}ms.push(performance.now()-t1)}}}if(D.over(g))break}
 games++;for(const k of D.restarts(all,Q,'normal')){const z=at(0);for(const m of all.slice(0,k))D.play(z,m);good++;if(D.over(z)||H(z).length!==2)bad++}}
ms.sort((a,b)=>a-b);console.log('games',games,'spots offered',good,'with a hero missing',bad,'| before',n,'over there',over,'doomed within turns',JSON.stringify(doom),'ms mid/max',ms[ms.length>>1]?.toFixed(1),ms.at(-1)?.toFixed(0));

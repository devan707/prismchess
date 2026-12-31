// The skeletons with no hounds: how many are left if she shoots on turn t at each square she can reach. node window.mjs ; O=overrides
import {D,at,sq,R,C} from './base.mjs';
const base=()=>{const g=at(2,sq(24,3),sq(24,4));g.tale[9]&=~(1<<D.TORCHES.indexOf(D.order()[4]));return g};
let g=base();const quiet=g=>{for(let i=0;i<g.tale[1];){const s=g.pack[i*2];if(!(g.pack[i*2+1]&2)){g.b[s]=0;g.pack.copyWithin(i*2,i*2+2,g.tale[1]*2);g.tale[1]--}else i++}};
const wait=g=>{D.play(g,D.moves(g).at(-1));if(D.over(g))return;D.play(g,D.moves(g)[0]);quiet(g)};
// stay put: a move that changes nothing is the last one
for(let t=1;t<24;t++){const M=D.men(g).map(m=>R(m.s));const sh=D.moves(g).filter(q=>{const d=D.dec(q);return d.kind===D.SHOOT&&g.fire[d.to]>=200&&D.warm(g,d.from)});
 const res=sh.map(q=>{const z=D.clone(g);D.play(z,q);D.play(z,D.moves(z)[0]);quiet(z);let min=5;for(let i=0;i<9&&!D.over(z);i++){wait(z);min=Math.min(min,D.men(z).length)}return `${R(D.dec(q).to)}:${min}${D.over(z)?'!':''}`});
 console.log('turn',t,'since',D.since(g),'rows',M.join(','),'| left after a shot',res.join(' ')||'-');wait(g);if(D.over(g)){console.log('over');break}}

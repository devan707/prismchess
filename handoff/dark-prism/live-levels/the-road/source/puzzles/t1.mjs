import {D} from './real.mjs';import {quest,show} from './solve.mjs';import {MAPS} from './maps.mjs';
const g=D.start(quest(MAPS.N,14)),o=11*7;const at=(r,c)=>o+r*7+c;
for(const s of D.cells)if(g.b[s]&&g.b[s]<=3)g.b[s]=0;g.b[at(7,4)]=2;g.b[at(8,1)]=1;g.tale[5+2]=9;g.tale[16]=1;console.log(show(g));
console.log(D.moves(g).map(m=>D.dec(m)).filter(d=>d.from===at(7,4)).map(d=>[d.kind,(d.to-o)/7|0,(d.to-o)%7].join()).join('  '));

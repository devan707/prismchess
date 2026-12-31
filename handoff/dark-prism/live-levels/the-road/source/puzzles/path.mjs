import {solve,line,show} from './solve.mjs';import {MAPS} from './maps.mjs';import {D} from './real.mjs';
const [,,n,f,o,cap='800']=process.argv;const r=solve(MAPS[n],+f,{cap:+cap,only:o==='-'?null:o,want:o==='-'?'':o}),w=r.out[o==='-'?'':o];if(!w){console.log('no way',Object.keys(r.out));process.exit()}
const l=[...line(w.w.p),w.w.m],g=D.start(r.q);const P=[show(g)];for(const m of l){D.play(g,m);D.play(g,D.moves(g)[0]);P.push(show(g))}
for(let i=0;i<P.length;i+=7){const b=P.slice(i,i+7).map(x=>x.split('\n'));console.log(b[0].map((_,k)=>b.map(x=>x[k]).join('   ')).join('\n'))}

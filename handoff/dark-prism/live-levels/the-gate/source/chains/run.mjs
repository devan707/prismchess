// node run.mjs <level> <who> <games> <seed> [rules json]
import {many,careful,Q} from './players.mjs';import {MAPS} from './maps.mjs';const [,,l,who='new',n='100',seed='1',m='']=process.argv;
if(m){const x=MAPS[m];for(const q of[Q,...Object.values(Q.levels)])if(q!==Q.levels.first){if(x.map&&(q===Q.levels.normal||q===Q.levels.hard))q.map=x.map;q.rise={...q.rise,...x.rise}}}
const W={new:{},run:{go:3},run2:{go:2},dash:{go:3,care:3},sharp:{go:1,care:3},run5:{go:5},side:{pair:8,gap:1},back:{go:.05},careful:{play:careful}};const r=many(l,W[who],+n,+seed,who==='careful'?60:80);
console.log(m.padEnd(10),l.padEnd(6),who.padEnd(7),`won ${r.won} open ${r.open} turns ${r.turns} fell ${r.fell} wonFell ${r.wonFell}`);

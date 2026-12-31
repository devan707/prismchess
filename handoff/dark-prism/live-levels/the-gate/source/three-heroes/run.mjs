// node run.mjs <level> <rules json> <who> <games> <seed>
import {many,careful,Q} from './players.mjs';const [,,l,rules,who='new',n='100',seed='1']=process.argv;
for(const q of[Q,...Object.values(Q.levels)])q.rise={...q.rise,...JSON.parse(rules)};
const W={new:{},prince:{by:[2]},run:{go:3},side:{pair:8,gap:1},back:{go:.05},careful:{play:careful},warrior:{by:[1],go:4}};const r=many(l,W[who],+n,+seed,who==='careful'?50:80);
console.log(l.padEnd(6),rules.padEnd(60),who.padEnd(7),`won ${r.won} open ${r.open} turns ${r.turns} fell ${r.fell} wonFell ${r.wonFell}`);

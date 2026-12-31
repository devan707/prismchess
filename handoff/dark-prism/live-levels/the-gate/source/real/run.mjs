// node run.mjs <level> <who> <games> <seed>
import {many,careful,Q} from './players.mjs';const [,,l,who='new',n='100',seed='1',slips]=process.argv;
if(slips!==undefined){for(const q of[Q,...Object.values(Q.levels)])q.rise={...q.rise,slips:+slips}}
const W={new:{},run:{go:4},side:{pair:14},back:{go:.05},careful:{play:careful}};const t=Date.now();console.log(l,who,n,JSON.stringify(many(l,W[who],+n,+seed,who==='careful'?60:80)),((Date.now()-t)/1000).toFixed(0)+'s');

import {many,careful} from './players.mjs';const [,,l,who,n,seed='1']=process.argv;
const W={any:{},prince:{by:[2]},warrior:{by:[1]},wizard:{by:[3]},runAny:{go:4},runW:{go:4,by:[1]},runZ:{go:4,by:[3]},back:{go:.05}};
console.log(l,who,JSON.stringify(many(l,W[who],+n,+seed)));

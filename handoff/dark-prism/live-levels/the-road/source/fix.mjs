import {game,Q,D,rng} from './real.mjs';import fs from 'fs';const out={};
for(const l of ['easy','normal','hard'])for(let i=1;i<40;i++){const r=game(l,{careful:1},rng(i));if(r.over>0&&D.check(Q,r.list,l)){out[l]=r.list;console.log(l,i,r.n,'turns');break}}
fs.writeFileSync('/home/claude/prismchess/tests/fixtures/won-roads.json',JSON.stringify(out)+'\n');

import {many,Q} from './players.mjs';for(const l of ['easy','normal','hard'])console.log(l,'today, always together',JSON.stringify(many(l,{by:[2],pair:14},200,1)));

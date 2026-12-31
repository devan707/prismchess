import {many} from './bots.mjs';import {base} from './q1.mjs';
const V={base,fast:{...base,come:t=>t>=2?1:0},run4:{...base,run:4}};
for(const [n,Q] of Object.entries(V)){console.log('##',n);
 for(const [k,o,N] of [['newbie no shield',{shield1:0,shield2:0},200],['newbie shield 1st',{shield1:1,shield2:1},200],['newbie shield later',{shield1:0,shield2:1},200],['think2 none',{n:2,shield1:0,shield2:0,fallCost:80},30],['think2 first',{n:2,shield1:1,shield2:1,fallCost:80},30],['think2 later',{n:2,shield1:0,shield2:1,fallCost:80},30]])console.log(k.padEnd(20),many(Q,o,N))}

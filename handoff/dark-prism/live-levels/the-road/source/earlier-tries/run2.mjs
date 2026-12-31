import {many} from './bots.mjs';import {base} from './q2.mjs';
const V={base,tight:{...base,waves:[[2,[[9,0]]],[4,[[10,1],[9,8]]],[7,[[10,2],[7,0],[8,8]]],[9,[[10,5],[10,1],[5,0],[4,8],[8,0]]],[11,[[10,2],[7,0],[3,8],[10,6],[9,8],[3,0]]]],again:1}};
for(const [n,Q] of Object.entries(V)){console.log('##',n);
 for(const [k,o,N] of [['newbie no shield',{shield1:0,shield2:0},200],['newbie shield 1st',{shield1:1,shield2:1},200],['newbie shield later',{shield1:0,shield2:1},200],['think2 none',{n:2,shield1:0,shield2:0,fallCost:80},12],['think2 first',{n:2,shield1:1,shield2:1,fallCost:80},12],['think2 later',{n:2,shield1:0,shield2:1,fallCost:80},12]])console.log(k.padEnd(20),many(Q,o,N))}

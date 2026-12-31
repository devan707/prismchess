import {L} from './levels.mjs';const E=L.easy,M=L.medium;const ev=k=>t=>t%k===0?1:0;
export const V={};for(const [n,x] of Object.entries({A:{total:12,stay:2},B:{total:14,after:ev(3),stay:2},C:{total:14,after:ev(3),stay:1},D:{total:16,after:ev(3),stay:2,burst:4},E:{total:16,after:ev(3),stay:0},F:{total:14,after:ev(2),stay:1,burst:4}}))V['easy '+n+JSON.stringify(x)]={...E,...x};
for(const [n,x] of Object.entries({A:{stay:2},B:{stay:1,burst:3},C:{total:18,stay:1,burst:3}}))V['med '+n+JSON.stringify(x)]={...M,...x};
const c={shield2:1,eye:.97};
export const P={'careless early':[{...c,eye:.85,shield1:1},300],'careful early':[{...c,shield1:1},400],'careful late':[{...c,late:1},300],'careful idle first':[{...c,idle:1},400]};

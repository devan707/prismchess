import {base as b} from './q3.mjs';import {P as P0} from './players.mjs';export const P=P0;
const a={...b,last:1};const ev=k=>t=>t%k===0?1:0;
export const V={
 easy:{...a,total:9,after:ev(4),back:0,run:4,charge:6,burst:3},
 easy2:{...a,total:12,after:ev(3),back:0,charge:6},
 med:{...a,total:16,after:ev(2),back:0,charge:6},
 medbig:{...a,total:16,after:ev(2),back:10,charge:6},
 hard:{...a,total:24,after:t=>1,back:6,charge:10}};

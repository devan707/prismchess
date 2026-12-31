import {base as b} from './q3.mjs';import {P as P0} from './players.mjs';export const P=P0;
const a={...b,last:1};const ev=k=>t=>t%k===0?1:0;
export const V={
 easyA:{...a,total:10,after:ev(3),back:0,run:4,charge:6},
 easyB:{...a,total:10,after:ev(3),back:0,charge:6,burst:3},
 easyC:{...a,total:8,after:ev(4),back:0,run:3,charge:6,burst:3},
 med:{...a,total:14,after:ev(2),back:8,charge:6},
 medlast0:{...a,last:0,total:14,after:ev(2),back:8,charge:6}};

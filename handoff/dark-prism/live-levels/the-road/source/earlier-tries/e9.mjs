import {base as b} from './q3.mjs';
const a={...b,last:1};const ev=k=>t=>t%k===0?1:0;
const med={...a,total:16,after:ev(2),back:0,charge:6},easy={...a,total:9,after:ev(4),back:0,run:4,charge:6,burst:3};
export const V={easy,easyfree:{...easy,free:1},med,medfree:{...med,free:1},hard:{...a,total:24,after:t=>1,back:6,charge:10}};
const c={shield1:1,shield2:1,eye:.97},n={n:2,shield1:1,shield2:1,fallCost:1000,width:8};
export const P={'careful new':[c,300],'careful, together':[{...c,pair:2},300],'careful, apart':[{...c,pair:-2},300],'plans':[n,20],'plans, together':[{...n,pair:2},20],'plans, apart':[{...n,pair:-2},20]};

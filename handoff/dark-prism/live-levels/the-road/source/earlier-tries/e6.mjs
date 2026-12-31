import {base as b} from './q3.mjs';import {P as P0} from './players.mjs';export const P=P0;
const a={...b,last:1,total:20};
export const V={a2:{...a,after:t=>t%2===0?1:0},a1:{...a,after:t=>1},a1big5:{...a,after:t=>1,back:5},t28:{...a,total:28,after:t=>1},nobow:{...a,bow:0,after:t=>1}};

import {base} from './q2.mjs';export {P} from './players.mjs';
const a={...base,big:12,bigAt:[[10,4],[10,3],[10,8]],back:8};
export const V={alpha:a,finite:{...a,pack:18,total:18},noback:{...a,back:0},alpha9:{...a,big:9}};

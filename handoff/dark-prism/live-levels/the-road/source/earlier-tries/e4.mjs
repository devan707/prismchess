import {base} from './q2.mjs';import {P as P0} from './players.mjs';export const P=P0;
const a={...base,big:12,bigAt:[[10,4],[10,3],[10,8]],back:8};
export const V={
 after2:{...a,after:t=>t%2===0?1:0,tail:16},
 after1:{...a,after:t=>1,tail:99},
 back4:{...a,back:4,after:t=>t%2===0?1:0,tail:16},
 burst3:{...a,burst:3,after:t=>1,tail:99},
 bigshield:{...a,after:t=>1,tail:99,daze:3},
};

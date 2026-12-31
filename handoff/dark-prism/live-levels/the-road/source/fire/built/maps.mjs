import {D,Q} from './real.mjs';const up=D.drawn(Q,'normal').map.slice(0,20);
const L={ x:["T..u...",".h...h.","bbbbbbb","::...::","::R..::","h..t..h","..A.W..","T.....T"] };
export const quest=(l,name,ov)=>{const bs=D.drawn(Q,l);return{...Q,...bs,levels:undefined,map:name&&name!=='-'?[...up,...L[name]]:bs.map,hunt:{...bs.hunt,...ov}}};

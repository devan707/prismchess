import {D,Q} from './real.mjs';const up=D.drawn(Q,'normal').map.slice(0,20);
const L={
 now:["...u..h","T..R...",".......","h...R.h","T......","...t...","..A.W..","T.....T"],
 hedge:["T..u...",".h...h.","bbbbbbb",".......","T..R...","h..t..h","..A.W..","T.....T"],
 hedgegrass:["T..u...",".h...h.","bbbbbbb",":::.:::","T:.R.:.","h..t..h","..A.W..","T.....T"],
 field:["T..u...",".h...h.","bbbbbbb","::::::.",":::R:::","h:.t.:h","..A.W..","T.....T"],
 throat:["T..u...","h.....h","TTbbTTT",".::::..","T.:R.:.","h..t..h","..A.W..","T.....T"],
 road:["T..u...",".h...h.","bbbbbbb","::...::","T:R..:.","h..t..h","..A.W..","T.....T"],
 road1:["T..u...",".h...h.","bbbbbbb",":::..::","T.:R.:.","h..t..h","..A.W..","T.....T"],
 pit:["TTTT.TT","uTh....",".h.....","bbb.R.h","::.....","T..R..h","h..t...","..A.W..","T.....T"],
 pitroad:["u.TT.TT",".hT....","h.T..R.","bbT....",":......",".::R..h","h..t..h","..A.W..","T.....T"],
 road4:["T.hu...",".h...h.","bbbbbbb","::...::","T:R..:.","h..t...","..A.W..","T.....T"],
 pitone:["u.TT.TT",".hT....","..T..R.","bbT....",":......",".::R..h","h..t...","..A.W..","T.....T"],
 pitwide:["u..T.TT",".h.T...","bbbT.R.","::.....","T......",".::R..h","h..t...","..A.W..","T.....T"],
 den:["TT.u.TT","T.h.h.T","bbbbbbb",":::.:::","T:.R.:.","h..t..h","..A.W..","T.....T"],
};
export const quest=(l,name,ov)=>{const bs=D.drawn(Q,l);return{...Q,...bs,levels:undefined,map:name&&name!=='-'?[...up,...L[name]]:bs.map,hunt:{...bs.hunt,...ov}}};

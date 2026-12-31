import {board,many,newcomer,careful} from './gate.mjs';
const [label,map,k,o,N,max]=process.argv[2].split('|');const p=JSON.parse(o||'{}');p.play={newcomer,careful}[p.play??'newcomer'];
const r=many(board(map,JSON.parse(k||'{}')),p,+N,3,+(max||80));console.log(label.padEnd(26),Object.entries(r).map(([a,b])=>a+' '+String(b).padStart(3)).join('  '));

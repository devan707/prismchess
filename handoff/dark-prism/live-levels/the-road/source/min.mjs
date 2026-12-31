// fewest turns until both are close and the torch is about to go out, with no hounds at all
import {D,Q} from './real.mjs';
export function least(level,over={}){const base=D.drawn(Q,level),q={...Q,...base,...over,levels:undefined,map:(over.map??base.map).map(r=>r.replace(/h/g,'.')),hunt:{...base.hunt,...over.hunt,fuel:60,start:999,every:999}};
 let F=[D.start(q,level)];const seen=new Set();const nx=()=>D.NEXT;let first=null,both=null,carry=null;
 for(let n=1;n<34&&(both===null||carry===null);n++){const N=[];for(const g of F)for(const m of D.moves(g)){const z=D.play(D.clone(g),m);if(D.over(z))continue;const T=[1,2].find(p=>D.lamp(z,p)>0);const at=p=>D.cells.find(s=>z.b[s]===p);const w=at(1),a=at(2);const k=[w,a,T,z.turn].join();if(seen.has(k))continue;seen.add(k);
  if(z.turn===1){z.turn=0}const cl=q.hunt.close;if(T){const h=T===1?w:a,o=T===1?a:w;if(D.dist[nx()][h]<=2){carry??=n;continue}if(D.dist[nx()][w]<=cl&&D.dist[nx()][a]<=cl){both??=n}}N.push(z)}F=N;}
 return{both,carry}}
if(process.argv[1].endsWith('min.mjs'))for(const l of['easy','normal','hard'])for(const c of [3,4,5])console.log(l,c,least(l,{hunt:{close:c}}),D.dist[D.NEXT][D.TORCHES[0]]);

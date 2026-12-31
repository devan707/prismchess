import {Dungeon as D} from '/root/work/p2/frame/engine.js';import {DUNGEONS} from '/root/work/p2/frame/dungeons.js';
export {D};const Q0=DUNGEONS.find(q=>q.id==='the-road');
export const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// O: overrides, {fuels,parts:{1:{most:4}},ember:..,map:{row:'...'}}
export const O=JSON.parse(process.env.O??'{}');
export function quest(){const n=Q0.levels.normal,h=n.hunt,{parts:P={},map:M={},...rest}=O;const map=O.field?[...n.map.slice(0,28),...O.field,...n.map.slice(39)]:n.map.map((l,r)=>M[r]??l);return{...Q0,levels:undefined,...n,map,hunt:{...h,...rest,parts:h.parts.map((p,i)=>({...p,...(P[i]??{})}))}}}
export const Q=quest();export const LOW=28+(O.field?.length??11);export const R=s=>s/7|0,C=s=>s%7,gap=(a,b)=>Math.max(Math.abs(R(a)-R(b)),Math.abs(C(a)-C(b))),sq=(r,c)=>r*7+c;
export const H=g=>D.cells.filter(s=>g.b[s]&&g.b[s]<=2);
export const show=(g,a=0,z=D.ROWS)=>{let s='';const men=new Map(D.men(g).map(m=>[m.s,m]));for(let r=a;r<z;r++){s+=String(r).padStart(2)+' ';for(let c=0;c<7;c++){const i=r*7+c,b=g.b[i],f=g.fire[i];s+=b===1?'W':b===2?'A':b===3?'Z':men.has(i)?'s':b===D.HOUND?(D.hounds(g).find(x=>x.s===i)?.low?'H':'h'):f>240?',':D.burning(g,i)?'*':f===200?'b':f===201?':':f===202?'=':f===203?'x':D.torch(g,i)>=0?'u':D.isOpen(i)?'.':Q.map[r][c]==='~'?'~':'#'}s+='\n'}return s};
/** The position right before part k begins, as if they'd just come there: heroes at w and a, holding a torch with `lamp` turns left. */
export function at(k,w,a,lamp=0,shield=0){const g=D.start(Q,'normal');if(!k)return g;for(const s of D.cells)if(g.b[s])g.b[s]=0;g.tale[1]=0;g.tale[15]=k+1;const ord=D.order(),n=k+2;for(let i=0;i<n;i++)g.tale[9]&=~(1<<D.TORCHES.indexOf(ord[i]));
 if(k===3||k===4){}for(const s of D.cells){const r=R(s);if(k>=2&&r>=30&&g.fire[s])g.fire[s]=r===LOW?203:0;if(k>=4&&r>=17&&g.fire[s]===201)g.fire[s]=0}
 g.b[w]=1;g.b[a]=2;g.tale[6]=lamp;if(shield)g.got|=1;return g}
export const turn=(g,m)=>{D.play(g,m);if(!D.over(g))D.play(g,D.moves(g)[0]);return g};
export const dead=g=>D.over(g)<0;

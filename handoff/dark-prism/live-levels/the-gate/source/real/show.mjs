// node show.mjs <level> <seed> [turns] : watch one game as text
import {D,game,rng} from './players.mjs';const [,,l='easy',sd='1',max='80']=process.argv;
const view=g=>{const B=D.bones(g);let h='';for(let r=0;r<D.ROWS;r++){for(let c=0;c<D.WIDE;c++){const s=r*D.WIDE+c,p=g.b[s],b=B.find(b=>b.s===s);h+=(p===1?'W':p===2?'A':p===3?'Z':p>3?(D.was(g,s)?'S':'s'):b?'':D.isOpen(s)?'.':'#')+(b?(p?'~':'x')+b.n:p?'  ':D.isOpen(s)?'  ':'  ')}h+='\n'}return h};
const r=game(l,{},rng(+sd),+max,(g,m)=>{const d=D.dec(m);console.log('turn',g.tale[1]+1,'gate',g.tale[0],'\n'+view(g),'->',g.b[d.from],d.from,'to',d.to,'kind',d.kind)});console.log('over',r.over,r.n);

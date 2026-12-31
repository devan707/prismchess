import {game,Q,D,rng} from './real.mjs';
const [,,l,k='{}',N='60',o='{}']=process.argv;const base=D.drawn(Q,l),q={...Q,...base,levels:undefined,hunt:{...base.hunt,...JSON.parse(k)}};const R=rng(5),c={};
for(let i=0;i<+N;i++){const r=game(l,JSON.parse(o),R,110,q);const g=D.start(q,l);let last=null,act=1;for(const m of r.list){last=D.clone(g);D.play(g,m)}const t=r.over<0?D.hunt(D.clone(last),[]).at(-1):null;const act2=D.act(last)>1;const key=r.over>0?'won':(act2?'after ':'before ')+(t?t[0]+' '+['','W','A','Z'][last.b[t[2]]]+' row '+(t[2]/7|0):'?');c[key]=(c[key]||0)+1}
console.log(l,k,Object.entries(c).sort((a,b)=>b[1]-a[1]).map(x=>x.join(':')).join(' | '))

const nm=['','W','A','Z'];
export const draw=(B,g)=>{const r=[];for(let i=0;i<B.R;i++){let l='';for(let j=0;j<B.C;j++){const s=i*B.C+j,h=g.h.indexOf(s),e=g.en.find(x=>x.p===s),b=g.bones.find(x=>x.p===s);l+=(h>0?nm[h]+(b?'_':' '):e?(e.k?nm[e.k].toLowerCase():e.home>=0?'g':'s')+(e.stun?'*':' '):b?b.n+(b.hero?'!':'x'):B.solid[s]?'##':s===B.D?'D ':'. ')}r.push(l)}return r.join('\n')};

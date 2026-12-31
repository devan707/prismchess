// The Castle's prizes: a lock, a whistle, a halberd head. Same metals, outline and size as the key, the shield and the helm. node castle/prizes.mjs
import {Resvg} from '@resvg/resvg-js';import fs from 'fs';
const M={bronze:['#f3bd93','#c67d47','#7b4322','#53290f','#ffdfc4'],silver:['#f4f7fb','#aab6c4','#66727f','#3f4853','#ffffff'],gold:['#ffe9a0','#e0a92e','#92620e','#5f3d05','#fff6cf']},INK='#0a0b10';
const both=(d,fill,D,extra='')=>[`<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="14" ${extra}/>`,`<path d="${d}" fill="${fill}" stroke="${D}" stroke-width="2.5" ${extra}/>`];
for(const[k,[a,b,c,d,hi]]of Object.entries(M)){
 const defs=`<defs><linearGradient id="m" x1=".1" y1="0" x2=".9" y2="1"><stop stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><linearGradient id="r" x1="0" y1="0" x2="1" y2="0"><stop stop-color="${b}"/><stop offset=".4" stop-color="${hi}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${b}"/><stop offset=".3" stop-color="${hi}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>`;
 const rivet=(x,y)=>`<circle cx="${x}" cy="${y}" r="5" fill="${hi}" stroke="${d}" stroke-width="2"/>`;
 // the lock
 const bow='M68 116V78a52 52 0 0 1 104 0v38h-26V80a26 26 0 0 0-52 0v36z',body='M52 104H188a12 12 0 0 1 12 12V166C200 200 164 226 120 226S40 200 40 166V116a12 12 0 0 1 12-12z';
 const[bo,bi]=both(bow,'url(#r)',d),[lo,li]=both(body,'url(#m)',d);
 const lock=bo+lo+bi+li+`<path d="M58 118H182V164C182 188 154 208 120 208S58 188 58 164z" stroke="${d}" stroke-width="2.5" opacity=".75"/><path d="M66 170V126H112" stroke="${hi}" stroke-width="7" opacity=".7"/>${[[52,122],[188,122],[62,186],[178,186]].map(q=>rivet(...q)).join('')}<path d="M120 136a17 17 0 0 1 9 31.5L135 196H105l6-28.500A17 17 0 0 1 120 136z" fill="${INK}" stroke="${d}" stroke-width="4"/>`;
 // the whistle, on its ring
 const tube='M60 98H150V84H186a10 10 0 0 1 10 10V146a10 10 0 0 1-10 10H60C42 156 32 144 32 127S42 98 60 98z';
 const[to,ti]=both('M30 104H142L156 92H206a8 8 0 0 1 8 8V140a8 8 0 0 1-8 8H156L142 156H30a10 10 0 0 1-10-10V114a10 10 0 0 1 10-10z','url(#v)',d);
 const ring=`<circle cx="12" cy="130" r="17" stroke="${INK}" stroke-width="21"/><circle cx="12" cy="130" r="17" stroke="${d}" stroke-width="11"/><circle cx="12" cy="130" r="17" stroke="url(#m)" stroke-width="7.500"/>`;
 const whistle=`<g transform="translate(120 120) scale(1.13) translate(-120 -120) rotate(-38 120 120) translate(5 -4)">${ring}${to}${ti}<path d="M108 103H142L128 132H108z" fill="${INK}" stroke="${d}" stroke-width="3.500"/><g fill="url(#v)" stroke="${d}" stroke-width="2.500"><rect x="36" y="99" width="16" height="62" rx="5"/><rect x="76" y="99" width="16" height="62" rx="5"/><rect x="158" y="88" width="13" height="64" rx="5"/></g><path d="M58 114H70M182 104H200" stroke="${hi}" stroke-width="6" opacity=".85"/></g>`;
 // the halberd
 const shaft='M111 116H129V232a4 4 0 0 1-4 4H115a4 4 0 0 1-4-4z',spike='M120 4 138 62 129 100H111L102 62z',axe='M126 88C158 82 180 62 192 36 214 66 220 122 194 168 180 148 156 134 126 134z',hook='M114 92 64 84 34 104 66 112 114 130z';
 const parts=[[shaft,'url(#r)'],[axe,'url(#m)'],[hook,'url(#m)'],[spike,'url(#r)']].map(([p,f])=>both(p,f,d));
 const halberd=`<g transform="translate(120 120) scale(.95) translate(-120 -120) rotate(14 120 120) translate(0 2)">${parts.map(p=>p[0]).join('')}${parts.map(p=>p[1]).join('')}<path d="M192 48C206 76 209 118 193 154" stroke="${hi}" stroke-width="6" opacity=".85"/><path d="M120 14V92" stroke="${d}" stroke-width="2.500" opacity=".7"/><path d="M103 84H137V138H103z" fill="url(#m)" stroke="${d}" stroke-width="2.500"/>${rivet(120,98)}${rivet(120,124)}<path d="M111 168H129M111 184H129M111 200H129" stroke="${d}" stroke-width="3"/></g>`;
 for(const[n,h]of Object.entries({lock,whistle,halberd}))fs.writeFileSync(`castle/${k}-${n}.png`,new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none" stroke-linecap="round" stroke-linejoin="round">${defs}${h}</svg>`,{fitTo:{mode:'width',value:360}}).render().asPng());
}

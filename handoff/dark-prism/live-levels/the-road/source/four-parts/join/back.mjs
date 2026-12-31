// Loses for real on the page, taps "go on from the last torch", and looks whether both heroes stand there and can move. node back.mjs lost-1.json [calm]
import fs from 'fs';import {open} from './ui.mjs';const J=JSON.parse(fs.readFileSync(process.argv[2])),calm=!!process.argv[3],{b,p,S}=await open({calm});p.setDefaultTimeout(2500);const T0=Date.now();
const look=()=>p.evaluate(()=>{const v=document.getElementById('view').getBoundingClientRect(),on=T.D.cells.filter(s=>T.G.b[s]&&T.G.b[s]<=2);return{n:T.past.length,over:T.D.over(T.G),both:on.length,drawn:on.map(s=>{const e=document.querySelector(`#men [data-p="${s}"].hero`);if(!e)return 'MISSING';const b=e.getBoundingClientRect(),o=getComputedStyle(e).opacity;return (b.y>=v.y-4&&b.bottom<=v.bottom+4?'seen':'off screen')+(o<1?' faint':'')}),busy:T.busy,moves:T.D.moves(T.G).length,sheet:document.getElementById('over').innerText.replace(/\s+/g,' ').slice(0,60)}});
for(const [k,L] of Object.entries(J)){if(Date.now()-T0>42000){console.log('time');break}
 await p.evaluate(L=>{document.getElementById('scene').hidden=true;document.getElementById('over').innerHTML='';T.fresh();for(const m of L.slice(0,L.length%2?-1:-2)){T.D.play(T.G,m);T.past.push(m)}T.draw()},L);await p.waitForTimeout(100);
 await p.evaluate(m=>{T.commit(m)},L.at(L.length%2?-1:-2));
 let ok=0;for(let i=0;i<150;i++){if(await p.evaluate(()=>{const c=document.getElementById('scene');if(!c.hidden)c.click();return !!document.querySelector('#over .end')})){ok=1;break}await p.waitForTimeout(100)}
 const btn=await p.evaluate(()=>[...document.querySelectorAll('#over .end .btn')].map(b=>b.textContent).slice(0,3).join(' / '));
 const hit=await p.evaluate(()=>{const b=document.querySelector('#over [data-do^=torch]');b?.click();return !!b});await p.waitForTimeout(700);const a=hit?await look():null;if(hit)await S('back-'+k);
 console.log(k,ok?'':'NO SHEET',btn,JSON.stringify(a))}
console.log('errors',p.errs);await b.close();

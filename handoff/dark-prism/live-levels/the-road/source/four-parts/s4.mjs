import {open,idle} from './ui.mjs';const {b,p,S}=await open({s:1});const q=(r,c)=>r*7+c;
const mv=async(f,t,w=500)=>{const ok=await p.evaluate(([f,t])=>{const D=T.D,L=D.moves(T.G).filter(m=>{const d=D.dec(m);return f<0?d.kind===D.WAIT:d.from===f&&d.to===t});if(!L.length)return 0;T.commit(L.at(f<0?-1:0));return 1},[f,t]);if(!ok)console.log('no move',f/7|0,f%7,t/7|0,t%7);await p.waitForTimeout(200);await idle(p);await p.waitForTimeout(w)};
await p.evaluate(()=>{document.getElementById('scene').hidden=true;T.fresh()});
// brush burning
await p.evaluate(([w,a])=>{T.mk(1,w,a,9);T.G.tale[15]=1;for(const s of [])0;T.draw()},[q(38,3),q(38,2)]);await p.waitForTimeout(300);await p.evaluate(s=>T.tap(s),q(38,3));await p.waitForTimeout(300);await S('b1');
await mv(q(38,3),q(39,2));await p.evaluate(s=>T.tap(s),q(38,2));await p.waitForTimeout(300);await S('b2');
await mv(q(38,2),q(36,2));await mv(-1);await mv(-1);await S('b3');await mv(-1);await S('b4');
console.log(p.errs.filter(e=>!/Fetch/.test(e)));await b.close();

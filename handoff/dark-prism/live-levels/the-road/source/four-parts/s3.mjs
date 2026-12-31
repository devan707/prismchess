import {open,idle} from './ui.mjs';const {b,p,S}=await open({s:1});const mv=async(f,t)=>{const ok=await p.evaluate(([f,t])=>{const D=T.D,L=D.moves(T.G).filter(m=>{const d=D.dec(m);return f<0?d.kind===D.WAIT:d.from===f&&d.to===t});if(!L.length)return 0;T.commit(L[0]);return 1},[f,t]);if(!ok)console.log('no move',f/7|0,f%7,t/7|0,t%7);await p.waitForTimeout(200);await idle(p);await p.waitForTimeout(500)};
const q=(r,c)=>r*7+c;await p.evaluate(()=>{document.getElementById('scene').hidden=true;T.fresh()});await p.waitForTimeout(400);await S('b1');
await p.evaluate(([w,a])=>T.mk(1,w,a),[q(41,3),q(40,4)]);await p.evaluate(()=>{T.G.tale[9]|=1<<T.D.TORCHES.indexOf(T.D.order()[1]);T.draw()});await p.waitForTimeout(300);
await mv(q(40,4),q(40,2));await S('b2');await mv(q(41,3),q(39,2));await mv(q(40,2),q(39,2));await mv(q(40,2),q(38,2));await S('b3');
await p.evaluate(s=>T.tap(s),q(38,2));await p.waitForTimeout(300);await S('b4');
console.log(p.errs.filter(e=>!/Fetch/.test(e)));await b.close();

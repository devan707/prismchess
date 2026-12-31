import {open,idle} from './ui.mjs';const {b,p,S}=await open({s:1});const q=(r,c)=>r*7+c;
const mv=async(f,t,w=500)=>{const ok=await p.evaluate(([f,t])=>{const D=T.D,L=D.moves(T.G).filter(m=>{const d=D.dec(m);return f<0?d.kind===D.WAIT:d.from===f&&d.to===t});if(!L.length)return 0;T.commit(L.at(f<0?-1:0));return 1},[f,t]);if(!ok)console.log('no move',f/7|0,f%7,t/7|0,t%7);await p.waitForTimeout(200);await idle(p);await p.waitForTimeout(w)};
await p.evaluate(()=>{document.getElementById('scene').hidden=true;T.fresh()});
await p.evaluate(([w,a])=>{T.mk(2,w,a,9);const g=T.G;g.tale[15]=1;for(const s of T.D.cells){const r=s/7|0,c=T.D.FLOOR.map[r][s%7];if(r>=30){if(c==='b')g.fire[s]=200;if(c===':')g.fire[s]=201;if(c==='w')g.fire[s]=202}}T.D.TORCHES.forEach((t,i)=>{if((t/7|0)===28)g.tale[9]|=1<<i});T.set(g)},[q(38,2),q(38,3)]);
await p.evaluate(s=>T.tap(s),q(38,3));await p.waitForTimeout(300);await S('b1');
await mv(q(38,3),q(36,1),100);await S('b2');await mv(q(38,2),q(39,2));await mv(-1);await S('b3');await mv(-1);await S('b4');
console.log(p.errs.filter(e=>!/Fetch/.test(e)));await b.close();

import {open,idle} from './ui.mjs';const {b,p,S}=await open({s:1});const q=(r,c)=>r*7+c;
const mv=async(f,t,w=500)=>{const ok=await p.evaluate(([f,t])=>{const D=T.D,L=D.moves(T.G).filter(m=>{const d=D.dec(m);return f<0?d.kind===D.WAIT:d.from===f&&d.to===t});if(!L.length)return 0;T.commit(L.at(f<0?-1:0));return 1},[f,t]);if(!ok)console.log('no move',f/7|0,f%7,t/7|0,t%7);await p.waitForTimeout(200);await idle(p);await p.waitForTimeout(w)};
await p.evaluate(()=>{document.getElementById('scene').hidden=true;T.fresh()});
await p.evaluate(([w,a])=>T.mk(3,w,a,4),[q(26,2),q(25,2)]);await p.waitForTimeout(300);
p.evaluate(([f,t])=>{const D=T.D;T.commit(D.moves(T.G).find(m=>D.dec(m).from===f&&D.dec(m).to===t))},[q(25,2),q(24,3)]);await p.waitForTimeout(1800);await S('b1');await idle(p);await p.waitForTimeout(600);await S('b2');
await mv(q(24,3),q(24,4));await mv(-1);await S('b3');console.log(await p.evaluate(()=>[T.D.over(T.G),T.D.part(T.G)]));
await p.evaluate(()=>{const D=T.D,g=D.clone(T.G);g.tale[1]=0;for(const s of D.cells)if(g.b[s]>3)g.b[s]=0;[[17,2],[18,2],[19,2],[20,2],[21,2]].forEach(([r,c])=>{const s=r*7+c;g.b[s]=4;g.pack.set([s,18],g.tale[1]++*2)});T.set(g)});await p.waitForTimeout(400);await p.evaluate(s=>T.tap(s),q(24,4));await p.waitForTimeout(300);await S('b4');
await mv(q(24,4),q(22,2),100);await S('c1');await mv(-1);await S('c2');for(let i=0;i<6;i++)await mv(-1,0,100);await S('c3');console.log(p.errs.filter(e=>!/Fetch/.test(e)));await b.close();

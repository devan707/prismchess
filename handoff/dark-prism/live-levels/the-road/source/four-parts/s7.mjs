import {open,idle} from './ui.mjs';const {b,p,S}=await open({s:1});const q=(r,c)=>r*7+c;
const mv=async(f,t,w=500)=>{const ok=await p.evaluate(([f,t])=>{const D=T.D,L=D.moves(T.G).filter(m=>{const d=D.dec(m);return f<0?d.kind===D.WAIT:d.from===f&&d.to===t});if(!L.length)return 0;T.commit(L.at(f<0?-1:0));return 1},[f,t]);if(!ok)console.log('no move',f/7|0,f%7,t/7|0,t%7);await p.waitForTimeout(200);await idle(p);await p.waitForTimeout(w)};
await p.evaluate(()=>{document.getElementById('scene').hidden=true;T.fresh()});
await p.evaluate(([w,a])=>T.mk(4,w,a,0,1),[q(6,3),q(5,4)]);await p.waitForTimeout(400);
await mv(q(6,3),q(5,3));await S('b1');await p.evaluate(()=>{const D=T.D,g=D.clone(T.G);g.tale[1]=0;for(const s of D.cells)if(g.b[s]>3)g.b[s]=0;g.tale[6]=2;T.set(g)});
await mv(-1,0,300);await S('b2');await mv(-1,0,300);await S('b3');await mv(-1);await mv(-1);await S('b4');
p.evaluate(()=>T.commit(T.D.moves(T.G).at(-1)));for(let i=0;i<9;i++){await p.waitForTimeout(900);await S('c'+i)}
await p.waitForTimeout(2500);await S('c9');for(let i=0;i<14;i++){await p.mouse.click(200,600);await p.waitForTimeout(700)}await S('d1');
console.log(p.errs.filter(e=>!/Fetch/.test(e)));await b.close();

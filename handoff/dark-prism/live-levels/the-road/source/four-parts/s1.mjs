import {open,idle} from './ui.mjs';const {b,p,S}=await open();await S('a1');
await p.click('[data-go=normal]');await p.waitForTimeout(3200);await S('a2');
// whole map picture
await p.evaluate(()=>{document.getElementById('scene').hidden=true;T.fresh();const v=document.getElementById('view');v.style.overflow='visible';});
console.log(p.errs);const box=await p.evaluate(()=>{const f=document.getElementById('lane').getBoundingClientRect();return [f.x,f.y,f.width,f.height]});console.log(box);
await b.close();

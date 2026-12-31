import {open,idle} from './ui.mjs';const {b,p,S}=await open({h:760,w:393,s:1});
await p.evaluate(()=>{document.getElementById('scene').hidden=true;T.fresh()});await p.waitForTimeout(400);
// the lane, cloned onto a page of its own at full height
await p.evaluate(()=>{const l=document.getElementById('lane'),r=l.getBoundingClientRect(),d=document.createElement('div');d.id='all';d.style.cssText=`position:absolute;left:0;top:0;width:${r.width}px;height:${r.height}px;z-index:99999;background:#000;--wide:7;--rows:54`;document.body.style.overflow='visible';document.documentElement.style.overflow='visible';document.body.append(d);d.className=l.className;while(l.firstChild)d.append(l.firstChild);for(const c of d.children){c.style.position='absolute';c.style.inset='0'}});
await p.setViewportSize({width:393,height:2640});await p.waitForTimeout(300);
for(const [n,a] of [['m1',0],['m2',1]])await p.screenshot({path:n+'.png',clip:{x:0,y:a*1307,width:339,height:1307}});console.log(p.errs);await b.close();

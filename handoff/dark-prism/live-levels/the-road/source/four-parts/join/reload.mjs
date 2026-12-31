// The app closed on the loss sheet, or on the old broken spot: opening it again goes back to a torch with both there.
import fs from 'fs';import {open} from './ui.mjs';const J=JSON.parse(fs.readFileSync(process.argv[2])),{b,p,S}=await open({calm:true});
for(const k of ['on1','on2','on3','in5'])if(J[k]){await p.evaluate(L=>{T.fresh();for(const m of L){T.D.play(T.G,m);T.past.push(m)}const k=Object.keys(localStorage).find(k=>{try{return JSON.parse(localStorage[k]).drawing}catch{}});const s=JSON.parse(localStorage[k]);s.past=L;s.over=true;localStorage[k]=JSON.stringify(s)},J[k]);await p.reload();await p.waitForTimeout(700);console.log(k,await p.evaluate(()=>({n:T.past.length,over:T.D.over(T.G),drawn:document.querySelectorAll('#men .hero').length})))}
console.log(p.errs);await b.close();

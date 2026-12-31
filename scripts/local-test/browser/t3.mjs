import {page,b,O} from './tags.mjs';
const p=await page(true,true);p.on('response',async r=>{if(r.url().includes('_serverFn')&&r.status()>=400||r.url().includes('5199')&&r.status()>=500)console.log(r.status(),r.url().slice(-60),(await r.text()).slice(0,400))});
await p.goto(O+'/create',{waitUntil:'domcontentloaded'});await p.waitForTimeout(8000);await b.close();

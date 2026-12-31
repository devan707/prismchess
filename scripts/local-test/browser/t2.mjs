import {page,b,O} from './tags.mjs';
const p=await page(true,true);
await p.goto(O+'/help#contact',{waitUntil:'domcontentloaded'});await p.waitForTimeout(9000);
console.log(p.url(),(await p.innerText('main')).slice(-900));await p.getByLabel('Your message').scrollIntoViewIfNeeded().catch(()=>{});await p.screenshot({path:'tform.png'});await b.close();

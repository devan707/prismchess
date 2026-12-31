import {page,b,O} from './tags.mjs'; const S=n=>`./t${n}.png`;
const p=await page(true,true);
// an unsaved game on the device



await p.goto(O+'/admin/reports',{waitUntil:'domcontentloaded'});await p.waitForTimeout(8000);console.log(p.url(),(await p.innerText('main')).slice(0,700).replace(/\n+/g,' | '));

await p.locator('main').getByText('Support',{exact:true}).first().click();await p.waitForTimeout(3500);const nn=p.getByRole('button',{name:'Not now'});if(await nn.count()){await nn.click();await p.waitForTimeout(500)}
console.log((await p.innerText('main')).slice(0,900).replace(/\n+/g,' | '));
const sh=p.getByRole('button',{name:'Show the board'});if(await sh.count()){await sh.first().click();await p.waitForTimeout(1500)}
await p.screenshot({path:S('admin'),fullPage:true});
const tr=p.getByRole('button',{name:'Try a copy'});if(await tr.count()){await tr.first().click();await p.waitForTimeout(6000);console.log('copy ->',p.url(),(await p.getByRole('dialog').allInnerTexts()).join('/').slice(0,200));await p.screenshot({path:S('copy')})}
await b.close();

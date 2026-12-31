import {page,b,O} from './tags.mjs'; const S=n=>`./t${n}.png`;
const p=await page(true,true);const hush=async()=>{for(const n of ['Not now','Accept']){const x=p.getByRole('button',{name:n});if(await x.count()){await x.first().click();await p.waitForTimeout(500)}}};
await p.goto(O+'/admin/npcs',{waitUntil:'domcontentloaded'});await p.waitForTimeout(25000);await hush();console.log((await p.innerText('main')).slice(0,700).replace(/\n+/g,' | '));await p.screenshot({path:S('npc1')});
const t=p.getByLabel(/do differently/).first();if(await t.count()){await t.fill('Shorter, and tease the maker a little');await p.screenshot({path:S('npc2')});
await p.getByRole('button',{name:'Try again'}).first().click();await p.waitForTimeout(3000);console.log('AGAIN:',(await p.locator('[data-sonner-toast]').allInnerTexts()).join('/'));
await p.getByRole('button',{name:/Throw it away/}).first().click();await p.waitForTimeout(3000);console.log((await p.innerText('main')).slice(0,500).replace(/\n+/g,' | '));}
const g=await page(false,true);await g.goto(O+'/',{waitUntil:'domcontentloaded'});await g.waitForTimeout(7000);await g.getByText('Invent a piece').first().evaluate(e=>e.scrollIntoView({block:'center'}));await g.waitForTimeout(400);await g.screenshot({path:S('home')});
await b.close();

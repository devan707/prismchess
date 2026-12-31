import {page,b,O} from './tags.mjs'; import {readFileSync} from 'node:fs'; const S=n=>`./t${n}.png`;
const p=await page(true,true);
await p.addInitScript(w=>{if(!localStorage.getItem('wdone')){localStorage.setItem('designer:work',w);localStorage.setItem('wdone','1')}},readFileSync('/tmp/work.json','utf8'));
const hush=async()=>{for(const n of ['Not now','Accept']){const x=p.getByRole('button',{name:n});if(await x.count()){await x.first().click();await p.waitForTimeout(500)}}};
await p.goto(O+'/help#contact',{waitUntil:'domcontentloaded'});await p.waitForTimeout(8000);await hush();
await p.getByLabel('Your message').fill('Teapots jump too far in my game.');await p.getByLabel('Your message').evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(300);await p.screenshot({path:S('form0')});
await p.getByRole('button',{name:/My odd game/}).click();
await p.getByRole('button',{name:'Pick a piece'}).click();await p.waitForTimeout(2500);await p.screenshot({path:S('pickpiece')});await p.getByRole('dialog').getByText('Teapot').first().click();await p.waitForTimeout(500);
await p.getByRole('button',{name:'Send message'}).click();await p.waitForTimeout(3000);
await p.evaluate(()=>{localStorage.removeItem('designer:work');sessionStorage.removeItem('designer:work')});
await p.goto(O+'/admin/reports',{waitUntil:'domcontentloaded'});await p.waitForTimeout(8000);await hush();
await p.locator('main').getByText('Support',{exact:true}).first().click();await p.waitForTimeout(4000);
await p.getByRole('button',{name:'Show the board'}).first().click();await p.waitForTimeout(1500);await p.screenshot({path:S('admin'),fullPage:true});console.log((await p.innerText('main')).slice(0,900).replace(/\n+/g,' | '));
await p.getByRole('button',{name:'Try it on a board'}).first().click();await p.waitForTimeout(6000);console.log(p.url());await p.screenshot({path:S('copy')});
await p.goto(O+'/create',{waitUntil:'domcontentloaded'});await p.waitForTimeout(6000);await hush();await p.screenshot({path:S('create')});
const x=p.getByRole('button',{name:/Your chest/}).first();await x.click();await p.waitForTimeout(1500);await p.screenshot({path:S('chest')});
await p.goto(O+'/',{waitUntil:'domcontentloaded'});await p.waitForTimeout(6000);await hush();const w=p.getByText('Invent a piece');console.log('wizard',await w.count());if(await w.count()){await w.first().evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(500);await p.screenshot({path:S('home')})}
const g=await page(false,false);await g.goto(O+'/create',{waitUntil:'domcontentloaded'});await g.waitForTimeout(7000);await g.screenshot({path:S('guest')});
await b.close();

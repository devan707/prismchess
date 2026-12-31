import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:393,height:760}});p.setDefaultTimeout(7000);p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto("http://localhost:8124/index.html");await p.waitForTimeout(500);
await p.click('[data-go=easy]');await p.waitForTimeout(900);for(let i=0;i<12;i++){const s=await p.$('.st-skip');if(!s)break;await p.evaluate(()=>document.querySelector('.st-skip')?.click());await p.waitForTimeout(600)}
await p.waitForTimeout(600);
await p.click('[data-go=play]');await p.waitForTimeout(1500);let n=0;

const S=async()=>{console.log(n,await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').slice(0,150)));await p.screenshot({path:`z${n++}.png`})};
const idle=async()=>{await p.waitForTimeout(200);await p.waitForFunction(()=>!T.busy);await p.waitForTimeout(500)};
const glow=()=>p.evaluate(()=>[...document.querySelectorAll('#floor .glow,#floor .go,#floor .aim,#floor [class*=hint],#floor [class*=want]')].map(e=>e.className+':'+e.dataset.s));
await S();console.log(await glow());
await p.evaluate(()=>{window.cellAt=(r,c)=>document.querySelector(`#floor [data-s="${r*7+c}"]`)});
const tap=async(r,c)=>{await p.evaluate(([r,c])=>cellAt(r,c).scrollIntoView({block:'nearest'}),[r,c]);await p.click(`#floor [data-s="${r*7+c}"]`,{force:true});await p.waitForTimeout(250)};
const find=k=>p.evaluate(k=>Array.from(T.G.b).findIndex(x=>x===k),k);
let w=await find(1);await tap(w/7|0,w%7);await tap(9,3);await idle();await S();w=await find(1);await tap(w/7|0,w%7);await tap(9,2);await idle();await S();
let a=await find(2);await tap(a/7|0,a%7);await tap(7,1);await idle();await S();console.log(await glow());await b.close();

// The three other quests still open, play three waits or moves, no errors
import {createRequire} from 'module';import fs from 'fs';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import {build} from './page2.mjs';
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});
await Promise.all([['the-escape','The Escape'],['the-gate','The Gate'],['dungeon-raid','Dungeon Raid']].map(async([id,n])=>{const p=await b.newPage({viewport:{width:393,height:760}});p.setDefaultTimeout(8000);p.on('pageerror',e=>console.log(id,'ERR',e.message));
try{fs.writeFileSync(`o-${id}.html`,build(id,n,{tail:'\nwindow.T={D,get G(){return G},get past(){return past},get busy(){return busy},commit};'}).replaceAll('window.origin)','"*")'));await p.goto(`file:///root/work/real/o-${id}.html`);await p.waitForTimeout(500);await p.click('[data-go=easy]');
const skip=async()=>{for(let i=0;i<14&&await p.evaluate(()=>{const s=document.querySelector('.st-skip');if(!s||!s.getClientRects().length)return false;s.click();return true});i++)await p.waitForTimeout(500)};
await p.waitForTimeout(900);await skip();await p.click('[data-go=play]');await p.waitForTimeout(1200);await skip();const e=await p.$('button:text-is("Skip")');if(e&&await e.isVisible())await e.click();await p.waitForTimeout(1000);await skip();
for(let i=0;i<3;i++){await p.evaluate(()=>{const m=T.D.moves(T.G);T.commit(m[m.length>>1])});await p.waitForFunction(()=>!T.busy);await p.waitForTimeout(300);await skip()}
console.log(id,'turns',await p.evaluate(()=>T.past.length));await p.screenshot({path:`o-${id}.png`})}catch(e){console.log(id,e.message.slice(0,200));await p.screenshot({path:`o-${id}.png`})}}));await b.close();

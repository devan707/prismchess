import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import fs from 'fs';import {build} from './page.mjs';import {execSync} from 'child_process';
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:393,height:760}});p.setDefaultTimeout(8000);p.on('pageerror',e=>console.log('ERR',e.message));let k=0;const S=()=>p.screenshot({path:`cd${k++}.png`});
await p.goto("http://localhost:8124/index.html");await p.waitForTimeout(800);await S();await p.click('[data-go=normal]');await p.waitForTimeout(900);await S();await p.click('[data-go=guide]');await p.waitForTimeout(500);await S();await p.click('[data-do="card:hound"]');await p.waitForTimeout(300);await S();await p.click('[data-do=guide]');await p.click('[data-do="card:torch"]');await p.waitForTimeout(300);await S();
await p.click('[data-do=guide]');await p.click('.sheet [data-do=close]');await p.waitForTimeout(300);await p.click('#menu');await p.waitForTimeout(300);await S();
await b.newPage;for(const id of ['dungeon-raid','the-escape']){fs.writeFileSync(`o-${id}.html`,build(id,id));const q=await b.newPage({viewport:{width:393,height:760}});q.on('pageerror',e=>console.log(id,'ERR',e.message));await q.goto(`file:///root/work/real/o-${id}.html`);await q.click('[data-go=easy]');await q.waitForTimeout(500);for(const s of ['[data-skip]','[data-go=play]']){const e=await q.waitForSelector(s,{timeout:4000}).catch(()=>0);if(e)await e.click();await q.waitForTimeout(700)}const e=await q.$('button:text-is("Skip")');if(e)await e.click();await q.waitForTimeout(500);await q.screenshot({path:`cd${k++}.png`})}
await b.close();execSync(`python3 -c "
from PIL import Image
W=Image.new('RGB',(1600,1530))
for i in range(${k}):
  a=Image.open(f'cd{i}.png');W.paste(a,(i%4*400,i//4*765))
W.save('sheet-cd.png')"`);

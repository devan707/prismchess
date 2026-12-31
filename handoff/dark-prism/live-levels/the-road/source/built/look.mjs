import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');
const [,,q='the-road',w='393',h='760',tag='s',lv='easy']=process.argv;const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:+w,height:+h}});p.setDefaultTimeout(8000);
p.on('pageerror',e=>console.log(q,'ERR',e.message));
await p.goto(q==='pub'?'http://localhost:8124/':'http://localhost:8123/'+q);await p.waitForTimeout(1200);const f=q==='pub'?p.frames()[1]:p;let k=1;const S=()=>p.screenshot({path:`${tag}${k++}.png`});
const skip=await f.$('[data-skip]');if(skip){await skip.click().catch(()=>{});await p.waitForTimeout(800)}
await S();await f.click(`[data-go=${lv}]`);await p.waitForTimeout(1300);await S();{const e=await f.$('[data-skip]');if(e){await e.click();await p.waitForTimeout(1500)}}await f.click('[data-go=play]');await p.waitForTimeout(1500);await S();
for(const t of ['Skip','Begin','Start']){const e=await f.$(`button:text-is("${t}")`);if(e&&await e.isVisible())await e.click().catch(()=>{})}
await p.waitForTimeout(1500);await S();if(await f.isVisible('#menu')){await f.click('#menu');await p.waitForTimeout(500);await S()}
await b.close();

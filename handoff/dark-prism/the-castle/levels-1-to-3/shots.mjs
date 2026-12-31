import {createRequire} from 'module';const {chromium}=createRequire('/opt/node-tools/node_modules/x.js')('playwright');
const [,,w=390,h=844]=process.argv;const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox','--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:2});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&!/fonts|fetch|net::/.test(m.text())&&console.log('LOG',m.text()));
await p.goto('file:///root/work/c3/page/index.html');await p.waitForTimeout(500);await p.screenshot({path:`s-title.png`});
await p.click('[data-go=medium]');await p.waitForTimeout(1200);await p.screenshot({path:'s-q1.png'});await p.click('[data-go=play]');await p.waitForTimeout(900);await p.screenshot({path:'s-talk.png'});
for(let i=0;i<2;i++){await p.click('#board');await p.waitForTimeout(400);} await p.screenshot({path:'s-r1.png'});
for(const n of [2,3]){await p.click('#menu');await p.click(`[data-do="room:${n}"]`);await p.waitForTimeout(900);await p.screenshot({path:`s-q${n}.png`});await p.click('[data-go=play]');await p.waitForTimeout(1000);if(n===3){await p.screenshot({path:'s-talk3.png'});for(let i=0;i<2;i++){await p.click('#board');await p.waitForTimeout(400);}}await p.screenshot({path:`s-r${n}.png`});}
await b.close();

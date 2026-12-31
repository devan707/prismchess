import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const c=await b.newContext({viewport:{width:393,height:760},hasTouch:true});const p=await c.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto("http://localhost:8124/index.html");await p.click('[data-go=normal]');await p.waitForTimeout(400);await p.click('[data-go=play]');await p.waitForTimeout(900);const e=await p.$('button:text-is("Skip")');if(e)await e.click();await p.waitForTimeout(700);
const st=()=>p.evaluate(()=>({past:T.past.length,back:document.querySelector('#back').disabled,left:document.querySelector('#left').textContent,pw:document.querySelector('#power').hidden?0:document.querySelector('#power').textContent,view:document.querySelector('#view').scrollTop}));
const tap=async s=>{await p.evaluate(s=>document.querySelector(`#floor [data-s="${s}"]`).scrollIntoView({block:'nearest'}),s);await p.click(`#floor [data-s="${s}"]`,{force:true});await p.waitForTimeout(250)};
console.log('start',await st(),await p.evaluate(()=>[...document.querySelectorAll('#men [data-s]')].map(x=>x.className+':'+x.dataset.s).slice(0,8)));
globalThis.window={};
const {D,Q}=await import('./engine-for-hand.mjs').catch(()=>({}));
// drive: play first moves of won Medium game until a torch is held beside the other
import fs from 'fs';const won=JSON.parse(fs.readFileSync('/home/claude/prismchess/tests/fixtures/won-roads.json'));console.log(Object.keys(won),JSON.stringify(won).slice(0,120));
await p.screenshot({path:'h0.png'});
const box=await p.locator('#view').boundingBox();const v0=(await st()).view;
const cd=await c.newCDPSession(p);const x=box.x+box.width/2;let y=box.y+120;await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=0;i<12;i++){y+=18;await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});await p.waitForTimeout(16)}await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(600);console.log('drag',v0,(await st()).view,(await st()).past);
await p.click('#wait');await p.waitForTimeout(900);console.log('wait',await st());await p.click('#back');await p.waitForTimeout(700);console.log('back',await st());
await b.close();

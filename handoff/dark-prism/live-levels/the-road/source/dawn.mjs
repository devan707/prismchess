// frames of the Wizard's light: replays a won Medium game up to the rescue, then a picture every 120 ms. node dawn.mjs tag w h [calm]
import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import fs from 'fs';import {attach,tell} from './ears.mjs';
import {D,Q} from '/root/work/torch/real.mjs';
const [,,tag='dw',w='393',h='760',calm]=process.argv;const list=JSON.parse(fs.readFileSync('/home/claude/prismchess/tests/fixtures/won-roads.json')).normal;
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:+w,height:+h},reducedMotion:calm?'reduce':'no-preference'});p.setDefaultTimeout(9000);p.on('pageerror',e=>console.log('ERR',e.message));
let g=D.start(Q,'normal'),i=0;while(!(D.act(g)>1)){D.play(g,list[i++])}const n=i-2; // moves before the hero's last move in the dark
await attach(p);await p.goto("http://localhost:8124/index.html");await p.click('[data-go=normal]');await p.waitForTimeout(450);await p.click('[data-go=play]');await p.waitForTimeout(900);const e=await p.$('button:text-is("Skip")');if(e)await e.click();await p.waitForTimeout(500);
await p.evaluate(l=>{for(const m of l){D.play(G,m);past.push(m)}draw()},list.slice(0,n));await p.waitForTimeout(500);await p.screenshot({path:`${tag}-0.png`});
const t0=Date.now();await p.evaluate(m=>{commit(m)},list[n]);
const times=[];for(let k=1;k<60&&Date.now()-t0<9000;k++){await p.screenshot({path:`${tag}-${k}.png`,type:'png'});times.push(Date.now()-t0);await p.waitForTimeout(40)}
console.log(times.join(' '));process.env.LIST=1;await tell(p);console.log(await p.evaluate(()=>window.__s.map(x=>x[0]+':'+Object.keys(HOST.sfx).find(k=>new Audio(HOST.sfx[k]).src===x[1])).join(' ')));await b.close();

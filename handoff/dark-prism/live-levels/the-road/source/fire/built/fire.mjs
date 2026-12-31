// the brush fire by taps: node fire.mjs tag w h
import {createRequire} from 'module';import fs from 'fs';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import {D,Q} from '/root/work/fire2/real.mjs';
const [,,tag='fx',w='360',h='640']=process.argv;const list=JSON.parse(fs.readFileSync('/root/work/live/tests/fixtures/won-roads.json')).normal;
// a line that loses somebody to the fire: play the won game until it burns, then look for it
let g=D.start(Q,'normal'),i=0;while(!D.kindles(g,list[i])||g.turn)D.play(g,list[i++]);const lit=i;
const loseFrom=(g,depth)=>{if(!depth)return null;for(const m of D.moves(g)){const a=D.play(D.clone(g),m);if(D.over(a))continue;const told=D.hunt(D.clone(a),[]);if(told.some(x=>x[0]==='burn'))return[m];}for(const m of D.moves(g).slice(0,60)){const a=D.play(D.clone(g),m);if(D.over(a))continue;D.play(a,D.moves(a)[0]);if(D.over(a))continue;const r=loseFrom(a,depth-1);if(r)return[m,...r]}return null};
const z=D.clone(g);D.play(z,list[lit]);D.play(z,list[lit+1]);const line=loseFrom(z,3);console.log('lit at turn',lit/2+1,'burn line',line?.map(m=>JSON.stringify(D.dec(m))));
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:1.25});p.setDefaultTimeout(6000);p.on('pageerror',e=>console.log('ERR',e.message));let k=0;
const S=async n=>{console.log(k,n,'|',await p.evaluate(()=>document.getElementById('say').textContent+' | '+document.getElementById('info').innerText.replace(/\s+/g,' ')));await p.screenshot({path:`${tag}${k++}.png`})};
const cards=async()=>{for(let i=0;i<14&&await p.evaluate(()=>{const s=document.querySelector('.st-skip');if(!s||!s.getClientRects().length)return false;s.click();return true});i++)await p.waitForTimeout(350)};
await p.goto('http://localhost:8124/index.html');await p.waitForTimeout(400);await p.click('[data-go=normal]');await p.waitForTimeout(800);await cards();await p.waitForTimeout(300);await cards();await p.click('[data-go=play]');await p.waitForTimeout(700);await cards();const e=await p.$('button:text-is("Skip")');if(e&&await e.isVisible())await e.click();await p.waitForTimeout(2500);
const commit=async m=>{const n=await p.evaluate(m=>{const n=T.past.length;T.commit(m);return n},m);await p.waitForFunction(q=>!T.busy&&(T.past.length>=q||document.querySelector('.end')),n+2);await p.waitForTimeout(250);await cards()};
for(let t=0;t<lit;t+=2)await commit(list[t]);
const tap=s=>p.click(`#floor [data-s="${s}"]`,{force:true}),fire=()=>p.evaluate(()=>Array.from(T.G.fire).join(''));
const m=D.dec(list[lit]);await tap(m.from);await p.waitForTimeout(200);await S('torch in hand, tapped');await tap(D.cells.find(s=>g.fire[s]===200&&Math.abs(s%7-m.from%7)>1));await p.waitForTimeout(200);await S('brush card');
await tap(m.from);const f0=await fire();await tap(m.to);await p.waitForTimeout(150);await S('just lit');await p.waitForFunction(()=>!T.busy);await p.waitForTimeout(400);await S('after the hounds');
const f1=await fire();await p.click('#back');await p.waitForTimeout(400);console.log('take back undoes the fire',await fire()===f0);await tap(m.from);await tap(m.to);await p.waitForTimeout(100);await p.waitForFunction(()=>!T.busy&&T.G.turn===0);await p.waitForTimeout(300);console.log('same again',await fire()===f1);
await p.reload();await p.waitForTimeout(900);for(const t of ['Go on','Continue','Keep playing','Resume']){const q=await p.$(`button:has-text("${t}")`);if(q&&await q.isVisible()){await q.click();break}}await p.waitForTimeout(900);console.log('reload keeps it',await p.evaluate(()=>window.T?Array.from(T.G.fire).join(''):'')===f1);await S('reloaded');
const gr=await p.evaluate(()=>{const e=document.querySelector('.dry.grass.next')??document.querySelector('.dry.grass');return e?+e.dataset.dry:-1});if(gr>=0){await tap(gr);await p.waitForTimeout(200);await S('grass card')}
if(line){for(const m of line)await commit(m);await p.waitForTimeout(900);await S('lost to the fire')}
await b.close();

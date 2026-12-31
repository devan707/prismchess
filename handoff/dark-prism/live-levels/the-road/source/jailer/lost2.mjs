// plays a won game (tests/fixtures/won-roads.json) by tapping, with pictures at the moments that matter: node replay.mjs level tag w h
import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import {execSync} from 'child_process';import fs from 'fs';
import {D,Q} from '/root/work/jail/real.mjs';
const [,,level='normal',tag='rp',w='393',h='760',stop='999']=process.argv;const list=JSON.parse(fs.readFileSync('/root/work/live/tests/fixtures/won-roads.json'))[level];
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:1.25});p.setDefaultTimeout(9000);p.on('pageerror',e=>console.log('ERR',e.message));
let k=0;const S=async n=>{console.log(k,n);await p.screenshot({path:`${tag}${k++}.png`})};
const cards=async()=>{for(let i=0;i<14;i++){const has=await p.evaluate(()=>{const b=document.querySelector('.st-skip');if(!b||!b.getClientRects().length)return false;return document.body.innerText.replace(/\s+/g,' ').slice(-160)});if(!has)return;if(!i){await p.waitForTimeout(500);await S('card: '+has)}await p.evaluate(()=>document.querySelector('.st-skip')?.click());await p.waitForTimeout(500)}};
import {attach,tell} from './ears.mjs';await attach(p);await p.goto("http://localhost:8124/index.html");await p.click(`[data-go=${level}]`);await p.waitForTimeout(450);;await cards();for(let i=0;i<8&&!(await p.$('[data-go=play]'));i++){await p.waitForTimeout(400);await cards()}await p.click('[data-go=play]');await p.waitForTimeout(900);await cards();const e=await p.$('button:text-is("Skip")');if(e)await e.click();await p.waitForTimeout(700);;
await cards();const g=D.start(Q,level);let lit=0,t=0,jail={};const once=async(k,ms=250)=>{if(jail[k])return;jail[k]=1;await p.waitForTimeout(ms);await S('jailer '+k+' turn '+t)};
for(let i=0;i<list.length&&t<+stop;i+=2){const m=list[i],x=D.dec(m);
 if(x.kind===D.WAIT)await p.click('#wait');else{const tap=async s=>{await p.evaluate(s=>document.querySelector(`#floor [data-s="${s}"]`).scrollIntoView({block:'nearest'}),s);await p.click(`#floor [data-s="${s}"]`,{force:true})};await tap(x.from);
 if(x.kind===D.BURST||x.kind===D.PASS){await p.click('#power');if(await p.evaluate(()=>!T.busy&&document.querySelector('#power b')?.textContent==='To whom?'))await tap(x.to)}else if(g.b[x.from]===1&&x.mid>=0){await tap(x.mid);await p.waitForFunction(()=>!T.busy);if(await p.evaluate(()=>!!T.step))await tap(x.to)}else{await tap(x.to);await p.waitForTimeout(230);if(await p.evaluate(()=>!!T.step))await tap(x.to)}}
 t++;const had=D.bears(g);D.play(g,m);const told=D.over(g)?[]:D.hunt(D.clone(g),[]);if(list[i+1]!==undefined)D.play(g,list[i+1]);
 if(!had&&D.bears(g)){await p.waitForTimeout(500);await S('shield turn '+t)}
 if(told.some(q=>q[0]==='wind')){await p.waitForTimeout(1100);await S("wind turn "+t)}
 if(told.some(q=>q[0]==='light')){await p.waitForTimeout(150);await S('leap');await p.waitForTimeout(700);await S('blackout turn '+t);await p.waitForTimeout(1000);await S('flash');await p.waitForTimeout(3000);await S('wizard');lit=1}
 if(told.some(q=>q[0]==='eyes')){globalThis.eyes=1}
 if(told.some(q=>q[0]==='march'&&q[3]))await once('swap',420);for(const k of ['march','whistle','flee'])if(told.some(q=>q[0]===k))await once(k,k==='flee'?300:k==='march'?350:500);
 for(let w=0;w<60;w++){const r=await p.evaluate(q=>!T.busy&&T.past.length>=q||!!document.querySelector('.end'),Math.min(list.length,i+2));if(r)break;await cards();await p.waitForTimeout(250);if(w===59)console.log('stuck',t)}
 await cards();{const same=await p.evaluate(b=>Array.from(T.G.b).join()===b,Array.from(g.b).join());if(!same&&!D.over(g)){globalThis.bad=(globalThis.bad??0)+1;console.log('MISMATCH',t)}}
 if(D.act(g)>1&&D.keep(g)>=0&&D.cells.some(s=>g.b[s]&&g.b[s]<=3&&Math.max(Math.abs((s/7|0)-(D.keep(g)/7|0)),Math.abs(s%7-D.keep(g)%7))<=1))await once('beside',100);
 if(globalThis.eyes){globalThis.eyes=0;await S('eyes')}
 if(lit===1){lit=2;await S('after light')}
 if([4,9].includes(t))await S('turn '+t);if(!lit&&!(globalThis.seen>3)&&await p.evaluate(()=>{const e=document.querySelector('.shape'),v=document.getElementById('view');if(!e)return false;const a=e.getBoundingClientRect(),b=v.getBoundingClientRect();return a.top>b.top-5&&a.bottom<b.bottom+5})){globalThis.seen=(globalThis.seen??0)+1;await S('shape seen '+t)}}

let seen={};for(let i=0;i<14&&!await p.$('.end');i++){const say=await p.evaluate(()=>document.getElementById('say').textContent);if(!seen[say]){seen[say]=1;await p.waitForTimeout(500);await S('say: '+say)}await p.click('#wait').catch(()=>{});await p.waitForFunction(()=>!T.busy||document.querySelector('.end'),null,{timeout:9000}).catch(()=>{});await cards();await p.waitForTimeout(250)}
await p.waitForTimeout(1500);await S('lost');console.log(await p.evaluate(()=>document.querySelector('.end')?.innerText.replace(/\s+/g,' ')));
await p.click('.end [data-do=back]').catch(()=>{});await p.waitForTimeout(700);
await p.click('[aria-label*=enu]');await p.waitForTimeout(400);await p.click('text=How to play');await p.waitForTimeout(500);
const t2=await p.evaluate(()=>document.querySelector('#over').innerText);console.log(t2.split('\n').filter(l=>/jailer|whistl/i.test(l)).join('\n'));await b.close();

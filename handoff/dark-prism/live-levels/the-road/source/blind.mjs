// plays a won game (tests/fixtures/won-roads.json) by tapping, with pictures at the moments that matter: node replay.mjs level tag w h
import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import {execSync} from 'child_process';import fs from 'fs';
import {D,Q,rng} from '/root/work/torch/real.mjs';
const [,,level='normal',tag='rp',w='393',h='760',seed='1']=process.argv;
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:1.25});p.setDefaultTimeout(9000);p.on('pageerror',e=>console.log('ERR',e.message));
let k=0;const S=async n=>{console.log(k,n);await p.screenshot({path:`${tag}${k++}.png`})};
function newcomer(g,o,R){let b=[-1e9];const nx=D.torch(g,D.NEXT)>=0?D.NEXT:D.DOOR;for(const m of D.moves(g)){const z=D.play(D.clone(g),m);if(D.over(z)<0)continue;const H=D.cells.filter(s=>z.b[s]&&z.b[s]<=2),lit=Math.max(D.lamp(z,1),D.lamp(z,2));const first=D.torch(z,D.TORCHES[0])>=0;let v=first?-200:0;for(const h of H){v-=5*D.dist[first?D.TORCHES[0]:nx][h];}v-=40*D.threats(z).size;if(H.length>1){const d=H.map(h=>D.dist[nx][h]);v-=3*Math.abs(d[0]-d[1]);}v+=R()*o.fuzz-6*(o.been.get(H.join())??0);if(D.dec(m).kind===D.WAIT)v-=6;if(v>b[0])b=[v,m]}return b[1]??D.moves(g)[0]}
import {attach,tell} from './ears.mjs';await attach(p);await p.goto("http://localhost:8124/index.html");await p.click(`[data-go=${level}]`);await p.waitForTimeout(450);await p.click('[data-go=play]');await p.waitForTimeout(900);const e=await p.$('button:text-is("Skip")');if(e)await e.click();await p.waitForTimeout(700);
const g=D.start(Q,level);let lit=0,t=0;
const o={fuzz:+(process.argv[8]??20),been:new Map()},R=rng(+seed),log=[];let bad=0;
while(!D.over(g)&&D.act(g)<2&&t<40){const m=newcomer(g,o,R),x=D.dec(m);const who={1:'Warrior',2:'Archer'}[g.b[x.from]];log.push(x.kind===D.WAIT?'wait':`${who} ${x.from/7|0},${x.from%7}>${x.to/7|0},${x.to%7}`);
 if(x.kind===D.WAIT)await p.click('#wait');else{const tap=async s=>{await p.evaluate(s=>document.querySelector(`#floor [data-s="${s}"]`).scrollIntoView({block:'nearest'}),s);await p.click(`#floor [data-s="${s}"]`,{force:true})};await tap(x.from);
 if(x.kind===D.BURST||x.kind===D.PASS){await p.click('#power');if(await p.evaluate(()=>!T.busy&&document.querySelector('#power b')?.textContent==='To whom?'))await tap(x.to)}else if(g.b[x.from]===1&&x.mid>=0){await tap(x.mid);await p.waitForFunction(()=>!T.busy);if(await p.evaluate(()=>!!T.step))await tap(x.to)}else{await tap(x.to);await p.waitForTimeout(230);if(await p.evaluate(()=>!!T.step))await tap(x.to)}}

 t++;D.play(g,m);if(!D.over(g))D.play(g,D.moves(g)[0]);const H=D.cells.filter(s=>g.b[s]&&g.b[s]<=2);o.been.set(H.join(),(o.been.get(H.join())??0)+1);
 await p.waitForFunction(q=>!T.busy&&(T.past.length>=q||document.querySelector('.end')),t,{timeout:15000}).catch(()=>{});await p.waitForTimeout(120);
 const same=await p.evaluate(b=>Array.from(T.G.b).join()===b,Array.from(g.b).join());if(!same&&!D.over(g))bad++;
 if(D.dark(g)&&!D.over(g))await S('dark '+t)}
await p.waitForTimeout(900);await S('end');console.log(JSON.stringify({level,seed,saved:D.act(g)>1,turns:t,mismatch:bad,screenSaved:await p.evaluate(()=>T.D.act(T.G)>1),end:await p.evaluate(()=>document.querySelector('.end p')?.textContent)}));console.log(log.join(' | '));await tell(p);await b.close();

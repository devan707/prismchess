// plays the lesson, then a game by the careful player, with pictures
import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import {execSync} from 'child_process';
import {D,Q,simple,careful,rng} from '/root/work/torch/real.mjs';
const [,,level='easy',seed='1',tag='g',who='careful',lesson='',w='393',h='760',secs='50']=process.argv;const R=rng(+seed),o={been:new Map(),width:5,n:1};
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:1.25});p.setDefaultTimeout(9000);p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.split('\n').slice(1,3).join('|').slice(-160)));
await p.goto("http://localhost:8124/index.html");await p.click(`[data-go=${level}]`);await p.waitForTimeout(450);await p.click('[data-go=play]');await p.waitForTimeout(900);let k=0;const S=async()=>{if(k<4)await p.screenshot({path:`${tag}${k++}.png`})};
if(lesson){for(let i=0;i<9;i++){await p.waitForTimeout(350);await S();const n=await p.$('#lesson [data-learn=next]');const t=await p.evaluate(()=>document.querySelector('#lesson').hidden);if(t)break;if(n)await n.click();else{const s=await p.evaluate(()=>document.querySelector('.here')?.parentElement.dataset.s);if(!s){console.log('no target',i);break}await p.click(`[data-s="${s}"]`);await p.waitForTimeout(1300)}}}
else{const e=await p.$('button:text-is("Skip")');if(e)await e.click();await p.waitForTimeout(700);let turns=0;const t0=Date.now();const every=level==='hard'?3:4;
while(turns<90&&Date.now()-t0<+secs*1000){const past=await p.evaluate(()=>[...T.past]);const g=D.start(Q,level);for(const m of past)D.play(g,m);if(D.over(g))break;let m=(who==='simple'?simple:careful)(g,o,R);{const ps=[1,2,3].map(h=>D.cells.find(s=>g.b[s]===h)).filter(s=>s>=0&&D.lamp(g,g.b[s])>0).map(s=>{const l=[];D.movesFrom(g,s,l);return l.filter(n=>D.dec(n).kind===D.PASS)});globalThis.pt??={};for(const l of ps)if(l.length&&!pt[l.length]){const n=l.at(-1),z=D.play(D.clone(g),n);if(D.over(z)||D.moves(z).some(e=>D.over(D.play(D.clone(z),e))<0))continue;pt[l.length]=1;m=n;console.log('pass with',l.length,'choices, turn',turns);k=0}}const x=D.dec(m);
 if(x.kind===D.WAIT)await p.click('#wait');else{const tap=async s=>{await p.evaluate(s=>{const e=document.querySelector(`#floor [data-s="${s}"]`);e.scrollIntoView({block:'nearest'})},s);await p.click(`#floor [data-s="${s}"]`,{force:true})};await tap(x.from);if(turns%every===1)await S();if(x.kind===D.BURST||x.kind===D.PASS){await p.click('#power');if(await p.evaluate(()=>!T.busy&&document.querySelector('#power b')?.textContent==='To whom?')){await p.screenshot({path:tag+'choose.png'});await tap(x.to)}}else if(g.b[x.from]===1&&x.mid>=0){await tap(x.mid);await p.waitForFunction(()=>!T.busy);if(await p.evaluate(()=>!!T.step))await tap(x.to)}else{await tap(x.to);await p.waitForTimeout(230);if(await p.evaluate(()=>!!T.step))await tap(x.to)}}
 if(x.kind===D.PASS){await p.waitForTimeout(1500);console.log('passed ok',await p.evaluate(m=>T.past.includes(m),m),'errors none');await p.screenshot({path:tag+'after.png'})}
 turns++;const z=D.play(D.clone(g),m);let light=0;if(!D.over(z))light=D.hunt(D.clone(z),[]).some(q=>q[0]==='light');if(light){await p.waitForTimeout(1000);await S();await p.waitForTimeout(1600);await S()}
 await p.waitForFunction(q=>!T.busy&&T.past.length>=q||document.querySelector('.end'),past.length+(D.over(z)?1:2),{timeout:12000}).catch(async e=>{console.log('stuck',turns,JSON.stringify(x));await S()});await p.waitForTimeout(60);
 const pos=D.cells.filter(s=>z.b[s]&&z.b[s]<=3).map(s=>z.b[s]+':'+s+(D.lamp(z,z.b[s])>0)).join();o.been.set(pos,(o.been.get(pos)||0)+1)}
await p.waitForTimeout(1300);await S();console.log(level,seed,JSON.stringify(await p.evaluate(()=>[T.D.over(T.G),T.past.length,document.querySelector('.end h2')?.textContent,document.querySelector('.end p')?.textContent])),turns)}
await b.close();execSync(`python3 -c "
from PIL import Image
import math
n=${k};a0=Image.open('${tag}0.png');r=400/a0.width;H=int(a0.height*r)+4
W=Image.new('RGB',(1604,math.ceil(n/4)*H))
for i in range(n):
  a=Image.open(f'${tag}{i}.png').resize((398,int(a0.height*r)));W.paste(a,(i%4*401,i//4*H))
W.save('sheet-${tag}.png')"`);

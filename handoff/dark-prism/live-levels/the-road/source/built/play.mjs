// Plays a whole game through the page with taps, the way a player would. node play.mjs level seed shots
import {createRequire} from 'module';const require=createRequire('/opt/node-tools/node_modules/x.js');const {chromium}=require('playwright');import fs from 'fs';import {build} from './page.mjs';import {execSync} from 'child_process';
import {thinker,newbie,rng,D} from './bots.mjs';import {DUNGEONS} from '/home/claude/prismchess/src/quests/frame/dungeons.js';
const [,,level,seed='1',n='1',tag='p',idle='']=process.argv,Q=DUNGEONS.find(q=>q.id==='the-road'),R=rng(+seed),o={shield1:1,shield2:1,log:+seed%2?2:0,been:new Map(),pair:2};
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:393,height:760},deviceScaleFactor:1.5});p.setDefaultTimeout(9000);
p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.split('\n')[1]?.slice(-60)));

await p.goto("http://localhost:8123/the-road?won");await p.click(`[data-go=${level}]`);await p.waitForTimeout(450);await p.click('[data-go=play]');await p.waitForTimeout(500);
let k=0;const S=async()=>{if(k<16)await p.screenshot({path:`${tag}${k++}.png`})};await S();let lastAct=1,turns=0,taps=0;const t0=Date.now();
while(turns<70&&Date.now()-t0<150e3){const past=await p.evaluate(()=>[...T.past]);const g=D.start(Q,level);for(const m of past)D.play(g,m);if(D.over(g))break;
 const act=D.act(g);const m=idle&&act===1?D.moves(g).at(-1):+n?thinker(g,{...o,width:6},R,+n):newbie(g,o,R),x=D.dec(m);
 if(x.kind===D.WAIT)await p.click('#wait');else{await p.click(`[data-s="${x.from}"]`);if(x.kind===D.BURST)await p.click('#power');else if(g.b[x.from]===1&&x.mid>=0){await p.click(`[data-s="${x.mid}"]`);await p.waitForFunction(()=>!T.busy);if(await p.evaluate(()=>!!T.step))await p.click(`[data-s="${x.to}"]`)}else{await p.click(`[data-s="${x.to}"]`);await p.waitForTimeout(260);if(await p.evaluate(()=>!!T.step))await p.click(`[data-s="${x.to}"]`)}}
 turns++;const z=D.play(D.clone(g),m);let light=0;if(!D.over(z)){const told=D.hunt(D.clone(z),[]);light=told.some(q=>q[0]==='light')}
 if(light){await p.waitForTimeout(700);await S();await p.waitForTimeout(700);await S();await p.waitForTimeout(700);await S();await p.waitForTimeout(1500);await S()}
 await p.waitForFunction(q=>!T.busy&&T.past.length>=q||document.querySelector('.end'),past.length+(D.over(z)?1:2),{timeout:12000}).catch(async e=>{console.log('stuck',turns);await S();});
 const pos=[1,2,3].map(h=>D.cells.find(s=>z.b[s]===h)??-1).join();o.been.set(pos,(o.been.get(pos)||0)+1);
 if(light||(turns%4===0&&act===1&&turns<17)||(act===2&&turns%4===0))await S()}
await p.waitForTimeout(1500);await S();const g=await p.evaluate(()=>[T.D.over(T.G),T.past.length,document.querySelector('.end h2')?.textContent,document.querySelector('.end p')?.textContent]);console.log(level,seed,JSON.stringify(g),turns,'turns');
await b.close();execSync(`python3 -c "
from PIL import Image
W=Image.new('RGB',(1600,${Math.ceil(k/4)}*780))
for i in range(${k}):
  a=Image.open(f'${tag}{i}.png');a.thumbnail((398,776));W.paste(a,(i%4*400,i//4*780))
W.save('sheet-${tag}.png')"`);

import {createRequire} from 'module';const {chromium}=createRequire('/opt/node-tools/node_modules/x.js')('playwright');
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
await Promise.all(['the-escape','the-gate','the-road','dungeon-raid'].map(async q=>{const p=await b.newPage({viewport:{width:390,height:800}});const got=[];p.on('pageerror',e=>console.log(q,'ERR',e.message));p.on('request',r=>{if(/music\//.test(r.url()))got.push(r.url().split('/').pop())});
 await p.addInitScript(()=>{const o=AudioContext.prototype.createBufferSource;window.tapesMade=[];AudioContext.prototype.createBufferSource=function(){const s=o.call(this);tapesMade.push(s);return s}});
 await p.goto('http://localhost:8131/?quest='+q);await p.waitForTimeout(1200);
 for(const s of [1,2,3]){await p.evaluate(s=>{SOUND.open=true;return music(s,true)},s);await p.waitForFunction(n=>tapesMade.length>=n,s,{timeout:9000}).catch(()=>console.log(q,"no tape",s));await p.waitForTimeout(700);console.log(q,s,JSON.stringify(await p.evaluate(()=>{const t=tapesMade.at(-1);return{len:+t?.buffer?.duration.toFixed(3),a:t?.loopStart,b:t?.loopEnd,loud:+playing?.gain.gain.value.toFixed(2),state:room.state}})));}
 console.log(q,got.join(' '));}));await b.close();

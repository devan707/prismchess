import {createRequire} from 'module';const {chromium}=createRequire('/opt/node-tools/node_modules/x.js')('playwright');
const b=await chromium.launch({executablePath:'/root/work/chr/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
for(const w of [390,320,1100]){const p=await b.newPage({viewport:{width:w,height:844}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('response',r=>{if(r.status()>399)console.log(r.status(),r.url())});
await p.addInitScript(()=>{window.S=[];const o=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){S.push(this.src.split('/').slice(-2).join('/')+' '+this.volume);return o.call(this)}});
await p.goto('http://localhost:8126/');await p.waitForTimeout(700);console.log(w,'overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await p.screenshot({path:`/root/work/lp/s${w}.png`,fullPage:true});
if(w===390){for(const x of await p.$$('[data-n]')){await p.evaluate(()=>{S=[]});await x.click();await p.waitForTimeout(360);console.log(await x.getAttribute('aria-label'),'|',(await p.evaluate(()=>S)).join(', '),await p.evaluate(()=>[...document.querySelectorAll('.err')].map(e=>e.textContent).join('')))}await p.waitForTimeout(1800);console.log('still lit',await p.evaluate(()=>document.querySelectorAll('.on').length));}}
await b.close();

// loss → go on, take back, reload, menu, guide, practice, small height
import {open} from './ui.mjs';import fs from 'fs';import {D} from './base.mjs';
const which=process.argv[2],h=+(process.argv[3]??760),{b,p,S}=await open({calm:true,h,w:+(process.argv[4]??393)});p.setDefaultTimeout(2500);const L=JSON.parse(fs.readFileSync('line3.json'));
const btn=async re=>{const r=await p.evaluate(re=>{const B=[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&new RegExp(re,'i').test((b.textContent+' '+(b.ariaLabel??'')).trim())).at(-1);if(!B)return null;const r=B.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,B.textContent.trim().slice(0,40)]},re);if(!r){console.log('no button',re);return}await p.mouse.click(r[0],r[1]);await p.waitForTimeout(500)};
const st=()=>p.evaluate(()=>({turns:T.past.length/2,part:T.D.part(T.G),over:T.D.over(T.G),say:document.getElementById('over').innerText.replace(/\s+/g,' ').slice(0,260)}));
const calm=async()=>{for(let i=0;i<120&&await p.evaluate(()=>T.busy);i++)await p.waitForTimeout(80)};
const sq=async s=>{const r=await p.evaluate(s=>{const e=document.querySelector(`#floor [data-s="${s}"]`),v=document.getElementById('view').getBoundingClientRect();let b=e.getBoundingClientRect();if(b.y<v.y||b.bottom>v.bottom){e.scrollIntoView({block:'center'});b=e.getBoundingClientRect()}return[b.x+b.width/2,b.y+b.height/2]},s);await p.mouse.click(...r);await p.waitForTimeout(250);await calm()};
for(let i=0;i<20;i++){if(await p.evaluate(()=>!!window.T&&!document.getElementById('scene').hidden))break;await p.waitForTimeout(200)}await p.waitForTimeout(500);await btn('^Medium');await p.waitForTimeout(700);await btn('Skip');await p.waitForTimeout(600);
if(which==='practice'){await btn('^Begin');await S('f0');const step=async(a,c)=>{for(const s of [a,c])await sq(s)};
 const lay=async n=>{await S(n);console.log(n,await p.evaluate(()=>{const g=T.G;return JSON.stringify([[...document.querySelectorAll('button')].find(b=>b.offsetParent&&/skip/i.test(b.textContent))?.parentElement.parentElement.innerText.replace(/\s+/g,' ').slice(0,160),T.D.cells.filter(s=>g.b[s]).map(s=>[s/7|0,s%7,g.b[s]]),T.D.TORCHES.map(s=>[s/7|0,s%7,T.D.torch(g,s)])])}))};await p.waitForTimeout(600);await lay('f0');
 for(const [i,l] of JSON.parse(process.env.TAPS??'[]').entries()){for(const [r,c] of l)await sq(r*7+c);await p.waitForTimeout(900);await lay('f'+(i+1))}
}else{await btn('^Begin');await btn('^Skip');await calm();console.log(await st());
 await p.evaluate(l=>{T.goOn(0)},0);
 // play the known game up to part 2 at once, the way the page does it, by keeping it and reloading
 const key=await p.evaluate(()=>Object.keys(localStorage));console.log(key);
 if(which==='loss'){for(let i=0;i<72;i+=2){await p.evaluate(m=>T.commit(m),L[i]);await calm()}console.log(await st());
  await p.reload();await p.waitForTimeout(900);await S('g0');console.log('after reload',await p.evaluate(()=>[document.getElementById('scene').hidden,document.getElementById('scene').innerText.replace(/\s+/g,' ').slice(0,200)]));
  await p.waitForTimeout(700);await S('g1');console.log(await st());
  for(let k=0;k<30;k++){if((await st()).over)break;await btn('^Wait');await calm();await p.waitForTimeout(100)}await p.waitForTimeout(1200);await S('g2');console.log('lost',await st());
  await btn('Go on from');await calm();await p.waitForTimeout(700);await S('g3');console.log('went on',await st())}
 if(which==='menu'){await btn('menu');await S('h0');console.log(await st());await btn('How to play|guide');await S('h1');console.log((await p.evaluate(()=>document.getElementById('over').innerText)).replace(/\n+/g,' / '));}
}
console.log(p.errs.filter(e=>!/Fetch API/.test(e)));await b.close();

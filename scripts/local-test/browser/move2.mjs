import {b,who} from './two.mjs'; import { execSync } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs';
const U='http://127.0.0.1:5199', D='./', sql=q=>execSync(`psql -h /tmp -p 5499 -U postgres -d prism -Atc "${q}"`).toString().trim();
const go=async(p,u,ms=6000)=>{await p.goto(U+u,{waitUntil:'domcontentloaded'});await p.waitForTimeout(ms)}; const mails=()=>{try{const t=readFileSync('/tmp/real.log','utf8').trim().split('\n').filter(l=>!l.includes('prepare'));writeFileSync('/tmp/real.log','');return t.map(l=>'     '+l.slice(0,230)).join('\n')}catch{return '     -'}};
const id=sql("select id from matches order by created_at desc limit 1"); sql("update profiles set turn_email_opt_in=true"); mails();
const P={b:await who('b','bob'),a:await who('a','ann')}; const host=sql(`select host_color from matches where id='${id}'`), white=host==='w'?'a':'b', black=white==='a'?'b':'a';
const box=async p=>p.evaluate(()=>{const g=[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>300&&Math.abs(r.width-r.height)<3}).pop().getBoundingClientRect();return {x:g.x,y:g.y,width:g.width,height:g.height}});
const tap=async(p,c,r)=>{const e=await box(p); await p.mouse.click(e.x+e.width*(c+.5)/6,e.y+e.height*(r+.5)/6);await p.waitForTimeout(500)};
await go(P.a,'/g/bee-war',9000); console.log((await P.a.innerText('body')).slice(0,200).replace(/\n/g,' | '));
// A new challenge, a day older, then Carl.
await go(P.a,'/g/bee-war',7000); await P.a.getByRole('button',{name:/Challenge Bob/}).scrollIntoViewIfNeeded(); await P.a.screenshot({path:D+'m1.png'}); await P.a.getByRole('button',{name:/Challenge Bob/}).click(); await P.a.waitForTimeout(5000); const id2=P.a.url().split('/').pop();
const hook=()=>fetch(U+'/api/public/hooks/cleanup-stale-challenges',{method:'POST'}).then(r=>r.json()); await hook(); await new Promise(r=>setTimeout(r,2500)); console.log('same day:',sql(`select visibility from matches where id='${id2}'`));
sql(`update matches set created_at=now()-interval '25 hours' where id='${id2}'`); await hook(); await new Promise(r=>setTimeout(r,2500)); console.log('next day:',sql(`select visibility||' '||(expires_at-now())::text from matches where id='${id2}'`)); mails();
const carl=await who('c','carl'); await go(carl,'/',7000); await carl.getByRole('button',{name:/Not now|Accept/}).first().click({timeout:3000}).catch(()=>{}); await carl.keyboard.press('Escape'); await carl.waitForTimeout(500); await carl.getByRole('button',{name:'Play a person'}).first().click(); await carl.waitForTimeout(6000); console.log('CARL sits at',carl.url().endsWith(id2)?'Ann\'s game':carl.url(),sql(`select status from matches where id='${id2}'`)); console.log(mails());
console.log('SITEMAP',(await (await fetch(U+'/sitemap.xml')).text()).slice(0,260).replace(/\n/g,' ')); console.log('ROBOTS',(await fetch(U+'/robots.txt')).status);
await b.close();

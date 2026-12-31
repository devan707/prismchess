import { chromium } from 'playwright-core';
const ref=process.argv[2];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const j=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
async function run(name,provider,dark,w=390){
 const now=Math.floor(Date.now()/1000);
 const user={id:'a0000000-0000-4000-8000-00000000000a',aud:'authenticated',role:'authenticated',email:'ann@example.com',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,app_metadata:{provider},user_metadata:{},identities:[{id:'1',user_id:'a',provider}],created_at:'2026-01-01T00:00:00Z'};
 const tok=j({alg:'HS256',typ:'JWT'})+'.'+j({sub:user.id,exp:now+3600,email:user.email,role:'authenticated'})+'.c2ln';
 const ses={access_token:tok,refresh_token:'r',expires_in:3600,expires_at:now+3600,token_type:'bearer',user};
 const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2,colorScheme:dark?'dark':'light'});
 await c.addInitScript(([k,v,d])=>{localStorage.setItem(k,v);localStorage.setItem('prism-theme',d?'dark':'light');localStorage.setItem('theme',d?'dark':'light')},[`sb-${ref}-auth-token`,JSON.stringify(ses),dark]);
 const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
 const log=[];
 await c.route('https://*.lovable.cloud/**',async r=>{const q=r.request(),u=q.url();if(q.method()==='OPTIONS')return r.fulfill({status:200,headers:cors});
  if(!u.includes('/rest/')) log.push(q.method()+' '+u.replace(/^https:\/\/[^/]+/,'')+' '+(q.postData()??'').replace(/"password":"[^"]*"/,'"password":"…"').slice(0,140));
  if(u.includes('/token?grant_type=password')){const ok=JSON.parse(q.postData()).password==='right-one';return ok?r.fulfill({status:200,headers:cors,json:ses}):r.fulfill({status:400,headers:cors,json:{code:400,error_code:'invalid_credentials',msg:'Invalid login credentials'}})}
  if(u.includes('/auth/v1/user')){ if(q.method()==='PUT'){const bd=JSON.parse(q.postData()); return r.fulfill({status:200,headers:cors,json:{...user,...(bd.email?{new_email:bd.email}:{})}})} return r.fulfill({status:200,headers:cors,json:user})}
  if(u.includes('/logout'))return r.fulfill({status:204,headers:cors});
  if(u.includes('/rpc/get_my_profile'))return r.fulfill({status:200,headers:cors,json:{id:user.id,username:'ann',display_name:'Ann',onboarded:true,tos_version:'x',tos_accepted_at:'2026-12-29',welcomed_at:'2026-01-01'}});
  if(u.includes('/profiles'))return r.fulfill({status:200,headers:cors,json:u.includes('limit=1')||q.headers().accept?.includes('object')?{id:user.id,username:'ann',display_name:'Ann',onboarded:true,avatar:null,avatar_url:null,tos_accepted_at:'x'}:[]});
  return r.fulfill({status:200,headers:cors,json:[]})});
 const p=await c.newPage(); p.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,250))}); p.on('pageerror',e=>console.log(name,'ERR',e.message.slice(0,200)));
 return {p,c,log};
}
export {b,run};
const {p,log}=await run('pw','email',true);
await p.goto('http://127.0.0.1:5199/account',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(12000);
console.log(p.url(),(await p.innerText('body')).slice(0,700));
await p.screenshot({path:'./acc1.png',fullPage:true});
if(p.url().endsWith('/account')){
 await p.getByRole('button',{name:'Change your email'}).click(); await p.getByLabel('New email').fill('new@example.com'); await p.getByLabel('Your password',{exact:true}).fill('wrong'); await p.getByRole('button',{name:'Send the link'}).click(); await p.waitForTimeout(700); await p.screenshot({path:'./acc2.png',fullPage:true});
 await p.getByLabel('Your password',{exact:true}).fill('right-one'); await p.getByRole('button',{name:'Send the link'}).click(); await p.waitForTimeout(900); console.log('AFTER',(await p.innerText('main')).slice(0,200));
 await p.getByRole('button',{name:'Change your password'}).click(); await p.getByLabel('Your password now').fill('right-one'); await p.getByLabel('New password').fill('brand-new-1'); await p.waitForTimeout(300); await p.screenshot({path:'./acc3.png',fullPage:true}); await p.getByRole('button',{name:'Save new password'}).click(); await p.waitForTimeout(900);
 await p.getByRole('button',{name:'Delete your account'}).click(); await p.waitForTimeout(700); await p.screenshot({path:'./acc4.png'});
 console.log('wide',await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]));
 console.log(log.join('\n'));
}
const g=await run('g','google',false,360); await g.p.goto('http://127.0.0.1:5199/account',{waitUntil:'domcontentloaded'}); await g.p.waitForTimeout(5000); await g.p.getByRole('button',{name:'Delete your account'}).click().catch(e=>console.log('no')); await g.p.waitForTimeout(700); await g.p.screenshot({path:'./acc5.png'});
await b.close();

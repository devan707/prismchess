import { chromium } from 'playwright-core'; import { createHmac } from 'node:crypto';
const ref='bzwjjbyjupptjzrpdtda',S='local-test-secret-local-test-secret-1234',O='http://127.0.0.1:5199';
const j=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),now=Math.floor(Date.now()/1000);
const id='a0000000-0000-4000-8000-00000000000a',user={id,aud:'authenticated',role:'authenticated',email:'ann@example.com',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,app_metadata:{provider:'email'},user_metadata:{},identities:[],created_at:'2026-01-01T00:00:00Z'};
const h=j({alg:'HS256',typ:'JWT'})+'.'+j({sub:id,exp:now+7200,email:user.email,role:'authenticated',aud:'authenticated'});const tok=h+'.'+createHmac('sha256',S).update(h).digest('base64url');
const ses={access_token:tok,refresh_token:'r',expires_in:7200,expires_at:now+7200,token_type:'bearer',user};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
export async function page(signed,dark){const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1.5,colorScheme:dark?'dark':'light'});
 await c.addInitScript(([k,v,d])=>{if(v)localStorage.setItem(k,v);for(const x of ['announce','intro'])0;localStorage.setItem('prism-theme',d?'dark':'light')},[`sb-${ref}-auth-token`,signed?JSON.stringify(ses):null,dark]);
 const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'};
 await c.route('https://*.lovable.cloud/**',async r=>{const q=r.request(),u=q.url();if(q.method()==='OPTIONS')return r.fulfill({status:200,headers:cors});
  if(u.includes('/auth/v1/user'))return r.fulfill({status:200,headers:cors,json:user});
  if(u.includes('/rest/v1')){const H={...q.headers()};delete H.apikey;delete H.host;if(!signed)delete H.authorization;const x=await fetch('http://127.0.0.1:3333'+u.replace(/^.*\/rest\/v1/,''),{method:q.method(),headers:H,body:q.postData()??undefined});return r.fulfill({status:x.status,headers:{...cors,'content-type':x.headers.get('content-type')??'application/json','content-range':x.headers.get('content-range')??''},body:await x.text()})}
  return r.fulfill({status:200,headers:cors,json:{}})});
 const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300)));p.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,200))});return p}
export {b,O};

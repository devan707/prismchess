import { chromium } from 'playwright-core'; import { createHmac } from 'node:crypto';
const SECRET='local-test-secret-local-test-secret-1234',ref='bzwjjbyjupptjzrpdtda',b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sign=c=>{const h=b64({alg:'HS256',typ:'JWT'})+'.'+b64(c);return h+'.'+createHmac('sha256',SECRET).update(h).digest('base64url')};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'};
async function who(k,name,w=390,dark=true){const id=k&&`a0000000-0000-4000-8000-00000000000${k}`,now=Math.floor(Date.now()/1000);
 const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2,colorScheme:dark?'dark':'light'});let tok;
 if(k){const user={id,aud:'authenticated',role:'authenticated',email:name+'@example.com',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,app_metadata:{provider:'email'},user_metadata:{},identities:[],created_at:'2026-01-01T00:00:00Z'};
  tok=sign({sub:id,exp:now+7200,email:user.email,role:'authenticated',is_anonymous:false,aud:'authenticated'});
  await c.addInitScript(([k,v,d])=>{localStorage.setItem(k,v);localStorage.setItem('theme',d);localStorage.setItem('prism-theme',d);localStorage.setItem('pc:emailAsk','yes')},[`sb-${ref}-auth-token`,JSON.stringify({access_token:tok,refresh_token:'r',expires_in:7200,expires_at:now+7200,token_type:'bearer',user}),dark?'dark':'light']);}
 await c.route('https://*.lovable.cloud/**',async r=>{const q=r.request(),u=q.url().replace(/^https:\/\/[^/]+/,'');if(q.method()==='OPTIONS')return r.fulfill({status:200,headers:cors});
  if(u.startsWith('/auth/v1/user'))return r.fulfill({status:200,headers:cors,json:{id,email:name+'@example.com',aud:'authenticated',role:'authenticated',is_anonymous:false}});
  if(u.startsWith('/rest/v1')){const h={...q.headers()};delete h.apikey;delete h.host;delete h.origin;delete h.referer;if(!tok)delete h.authorization;const x=await fetch('http://127.0.0.1:3333'+u.slice(8),{method:q.method(),headers:h,body:q.postData()??undefined});return r.fulfill({status:x.status,headers:{...cors,'content-type':'application/json'},body:await x.text()})}
  return r.fulfill({status:404,headers:cors,json:{}})});
 const p=await c.newPage();p.on('pageerror',e=>console.log(name,'ERR',e.message.slice(0,200)));return p}
export {b,who};

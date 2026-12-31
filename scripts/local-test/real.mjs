// Dev server only: the real server code against the local database, and emails written down instead of sent.
import { appendFileSync } from 'node:fs'; import { createHmac } from 'node:crypto';
const real=globalThis.fetch, SECRET='local-test-secret-local-test-secret-1234', log=(...a)=>appendFileSync('/tmp/real.log',a.join(' ')+'\n');
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url'); const sign=c=>{const h=b64({alg:'HS256',typ:'JWT'})+'.'+b64(c);return h+'.'+createHmac('sha256',SECRET).update(h).digest('base64url')};
const SERVICE=sign({role:'service_role'}), J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
const mail={a:'ann',b:'bob',c:'carl'}; const acct=id=>({id,aud:'authenticated',role:'authenticated',email:`${mail[id.at(-1)]}@example.com`,email_confirmed_at:'2026-01-01T00:00:00Z'});
globalThis.fetch=async(u,o={})=>{const url=String(u?.url??u);const H=new Headers(o.headers??u?.headers);
 if(url.includes('ai.gateway')||url.includes('gateway.lovable')){const bd=o.body??'';log('AI',String(bd).slice(-900));return J({id:'1',object:'chat.completion',created:1,model:'x',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({say:'Rooks guarding a hive, Bob? Bold of you.'})}}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}})}
 if(url.includes('api.lovable.dev')){const b=JSON.parse(o.body??'{}');log(url.replace(/.*dev/,''),b.subject?`TO ${b.to} | ${b.subject} | ${b.send_at?Math.round((Date.parse(b.send_at)-Date.now())/60000)+' min':'now'} | ${b.idempotency_key} | ${b.text.replace(/\n+/g,' / ').slice(0,260)}`:JSON.stringify(b));return J({success:true,status:'scheduled',send_id:'1'})}
 if(url.includes('.lovable.cloud')){const path=url.replace(/^https:\/\/[^/]+/,'');const tok=(H.get('authorization')??'').replace(/^Bearer /,'');
  if(path.startsWith('/auth/v1/user')){return J(acct(JSON.parse(Buffer.from(tok.split('.')[1],'base64url')).sub))}
  if(path.startsWith('/auth/v1/admin/users/'))return J(acct(path.split('/').pop()));
  if(path.startsWith('/rest/v1')){const service=(H.get('apikey')??'')==='service-key-local';H.delete('apikey');const user=tok.split('.').length===3&&JSON.parse(Buffer.from(tok.split('.')[1],'base64url')).sub?.startsWith('a0000000');if(service)H.set('authorization','Bearer '+SERVICE);else if(!user)H.delete('authorization');
   const body=o.body??(u?.body?await u.clone().text():undefined);const r=await real('http://127.0.0.1:3333'+path.slice(8),{method:o.method??u?.method??'GET',headers:H,body});if(r.status>=400)log('DB',r.status,o.method??'GET',path.slice(0,160),(await r.clone().text()).slice(0,260));return r}
  if(path.startsWith('/storage/v1')){const {readFileSync,writeFileSync,mkdirSync,readdirSync,rmSync}=await import('node:fs');mkdirSync('/tmp/store/support',{recursive:true});const m=(o.method??'GET');const k=decodeURIComponent(path.split('piece-images')[1]??'').replace(/^\//,'').split('?')[0];log('STORE',m,path);
   if(path.includes('/object/list/'))return J(readdirSync('/tmp/store/support').map(name=>({name,id:name})));
   if(m==='POST'||m==='PUT'){const bd=o.body instanceof FormData?await [...o.body.values()].find(v=>v instanceof Blob)?.text()??[...o.body.values()].join(''):typeof o.body==='string'?o.body:await new Response(o.body).text();writeFileSync('/tmp/store/'+k,bd);return J({Key:k,Id:'1'})}
   if(m==='DELETE'){for(const x of JSON.parse(o.body).prefixes)rmSync('/tmp/store/'+x,{force:true});return J([])}
   try{return new Response(readFileSync('/tmp/store/'+k),{status:200,headers:{'content-type':'application/json'}})}catch{return J({statusCode:'404',error:'not_found',message:'no'},400)}}
  return J({},404)}
 return real(u,o)};

// Loaded into the dev server only. Fakes the database and the AI, and writes down what was asked of them.
import { appendFileSync } from 'node:fs';
const real=globalThis.fetch; const UID='a0000000-0000-4000-8000-00000000000a', PID='c0000000-0000-4000-8000-0000000000aa';
let chest=+(process.env.CHEST??96), asks=0; const st=globalThis.__st={requests:new Map(),offers:new Map()};
const log=(...a)=>appendFileSync('/tmp/fake.log',a.join(' ')+'\n');
const J=(o,s=200,h={})=>new Response(o===undefined?null:JSON.stringify(o),{status:s,headers:{'content-type':'application/json',...h}});
const L=(k,v)=>({k,v});
const bees=L('attack',{when:'turn',hit:'one',dir:'all',far:'1-3',often:'1',over:'yes',who:''});
function he(p){
  const fx=/What they say about it: ("(?:[^"\\]|\\.)*")/.exec(p); if(fx){log('FIX',fx[1]); const bf=/You answered with this piece: (\{.*\})/.exec(p); const pc=JSON.parse(bf[1]); return {name:pc.name,structure:false,lines:[...pc.lines.slice(0,-1),L('attack',{when:'turn',hit:'one',dir:'fwd',far:'1',often:'1',over:'yes',who:''})],parts:[['x','lines']]}}
  const w=/The player's wish: ("(?:[^"\\]|\\.)*")/.exec(p); const wish=w?JSON.parse(w[1]):''; const now=/The piece now: (\{.*\})\n/.exec(p); const was=now?JSON.parse(now[1]):{lines:[],structure:false};
  const lines=was.lines;
  if(/freez/.test(wish))return /One turn/.test(wish)?{name:was.name,structure:false,lines:[...lines,bees],parts:[[wish,'lines']]}:{name:was.name,structure:false,lines,parts:[[wish,'nothing']],missing:'freezing'};
  if(/asdf/.test(wish))return {lines:[]};
  if(/bees/.test(wish))return {name:was.name,structure:false,lines:[...lines,bees],parts:[[wish,'lines']]};
  if(/sing/.test(wish))return {name:was.name,structure:false,lines,parts:[[wish,'nothing']],missing:'singing when it wins'};
  if(/explode and dance/.test(wish))return {name:was.name,structure:false,lines:[...lines,L('attack',{when:'hit',hit:'self'})],parts:[['explode','lines'],['dance','nothing']],missing:'dance'};
  if(/already/.test(wish))return {name:was.name,structure:false,lines,parts:[[wish,'lines']]};
  if(/^what/.test(wish))return {say:'A shield keeps a piece from being taken for two turns.',lines:null,parts:[]};
  throw new Error('no');
}
globalThis.fetch=async(u,o={})=>{const url=String(u?.url??u); const method=(o.method??u?.method??'GET').toUpperCase(); let body=o.body??(u?.body?await u.clone().text():undefined);
 if(url.includes('ai.gateway')||url.includes('gateway.lovable')){const b=JSON.parse(body);const all=JSON.stringify(b.messages??b.input);const user=b.messages?.at(-1)?.content;const p=typeof user==='string'?user:user?.map(x=>x.text).join('');
   await new Promise(r=>setTimeout(r,900)); let out; if(b.model.includes('gemini')){ if(p.includes('outage'))return J({error:'down'},500); out=he(p);} else { const sys=JSON.stringify(b.messages[0].content); out=!sys.includes('You are the Blacksmith')?{wrong:[]}:/freez/.test(p)?{clear:false,do:'ask',q:'For how long?',options:['One turn','Until it is hit'],want:'It freezes an enemy.'}:/isn.t what they meant/.test(p)?{clear:true,do:'list',want:'x'}:/asdf/.test(p)?{do:'person',why:'no sense'}:{clear:true,do:'list',want:'It sings.'}; log('CLARITY',JSON.stringify(out)); } log('AI',b.model); return J({id:'1',object:'chat.completion',created:1,model:b.model,choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(out)}}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}});}
 if(url.includes('.lovable.cloud')){const path=url.replace(/^https:\/\/[^/]+/,''); const H=new Headers(o.headers??u?.headers); const one=(H.get('accept')??'').includes('object');
   if(path.startsWith('/auth/v1/user')) return J({id:UID,aud:'authenticated',role:'authenticated',email:'ann@example.com'});
   if(path.includes('/rpc/take_rate_limit')){const b=JSON.parse(body); if(b._key.startsWith('ability-request')){asks++; log('ask',asks); return J(process.env.NOLIMIT?true:asks<=b._max+Number(process.env.EXTRA??0));} return J(true)}
   if(path.includes('/rpc/take_ai_use'))return J('ok');
   if(path.includes('/rpc/pay_drawing_shards')){const n=JSON.parse(body)._shards; const c={daily:chest,size:100,extra:0,community:9000,won:[]}; if(chest<n)return J({...c,paid:null}); chest-=n; log('PAID',n,'left',chest); return J({...c,daily:chest,paid:{daily:n,extra:0}})}
   if(path.includes('/rpc/return_drawing_shards')){chest+=4;log('BACK 4 left',chest);return J({daily:chest,size:100,extra:0,community:9000,won:[],back:4})}
   if(path.includes('/rpc/open_chest')||path.includes('/rpc/chest'))return J({daily:chest,size:100,extra:0,community:9000,won:[]});
   if(path.includes('/piece_ability_requests')){ if(method==='GET'){const id=/[?&]id=eq\.([^&]+)/.exec(path)?.[1];const r=st.requests.get(id);return J(one||(H.get('accept')??'').includes('vnd')?r??null:r?[r]:[])} if(method==='POST'){const id=crypto.randomUUID();const b0=JSON.parse(body);const b=Array.isArray(b0)?b0[0]:b0;st.requests.set(id,b);log('REQUEST+',b.request_text,'piece',b.piece_id);return J(one?{id}:[{id}],201)} const id=/id=eq\.([^&]+)/.exec(path)?.[1]; if(method==='DELETE'){log('REQUEST-',st.requests.get(id)?.request_text);st.requests.delete(id);return new Response(null,{status:204})} if(method==='PATCH'){const c=JSON.parse(body);Object.assign(st.requests.get(id),c);const d={...c.details};delete d.made;log('REQUEST~',JSON.stringify({...d,talk:c.talk}));return path.includes('select=')?J([{id}]):new Response(null,{status:204})}}
   if(path.includes('/custom_pieces')){const row={id:PID,slug:'bee-keeper',name:'Bee Keeper',author_id:UID,description:'',visibility:'private',image_url:null,def:globalThis.__def??{id:'u:bee',name:'Bee Keeper',glyph:'♟',facesForward:true,options:[{condition:'none',kind:'move-or-capture',steps:[{captures:true,direction:{kind:'leap'},distance:1,jumps:true}]}]}}; if(method!=='GET'){const b=JSON.parse(body??'{}'); if(b.def)globalThis.__def=b.def; log('PIECE saved');} return J(one?{...row,def:globalThis.__def??row.def}:[row],method==='POST'?201:200)}
   if(path.includes('/notifications')&&method==='POST'){const b=JSON.parse(body); if(!Array.isArray(b)&&b.metadata?.offer){st.offers.set(b.id,b);log('OFFER',b.link,b.body);appendFileSync('/tmp/offer.json',JSON.stringify(b)+'\n')} else log('BELL',(Array.isArray(b)?b[0]:b).title); return J(undefined,201)}
   if(path.includes('/user_roles'))return J(path.includes('role=eq.admin')?[{user_id:'d0000000-0000-4000-8000-00000000000d'}]:[]);
   if(path.includes('/player_levels'))return J(one?{points:1,level:1,played:true}:[]);
   return J(one?null:[]);}
 return real(u,o);};

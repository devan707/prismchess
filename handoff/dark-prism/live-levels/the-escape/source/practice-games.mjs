// node run2.mjs map.json level plan n foeMs   plan: none | sword | archer (which comes first)
import fs from 'fs';
let src=fs.readFileSync('/home/claude/devan707/prismchess/src/quests/frame/engine.js','utf8');
const [file,lv='normal',plan='none',n='12',fms='250']=process.argv.slice(2);const Q=JSON.parse(fs.readFileSync(file));
const iS=Q.things.findIndex(t=>t.arms),iA=Q.things.findIndex(t=>t.frees),iK=Q.things.findIndex(t=>t.is==='key');
const no=plan==='sword'?`(i === ${iA} || i === ${iK}) && !(got >> ${iS} & 1)`:plan==='archer'?`i === ${iS} && !(got >> ${iA} & 1)`:'false';
const a=src;src=src.replace("&& ready(got, i))",`&& ready(got, i) && !(${no}))`).replace("let v = 0, n = 0, far = 0;",`let v = 0, n = 0, far = 0; if (w.me) { ${plan==='sword'?`if (!has(g,${iS}) && has(g,${iK})) v -= 2000;`:plan==='archer'?`if (has(g,${iS}) && !has(g,${iA})) v -= 2000;`:''} }`);if(plan!=='none'&&a===src)throw 1;
const T='/tmp/r2'+process.pid+'.mjs';fs.writeFileSync(T,src);const {Dungeon:D}=await import(T);fs.unlinkSync(T);
if(process.env.LV)Object.assign(D.LEVELS,JSON.parse(process.env.LV));
const eyes={...D.W.hero,me:1},out=[],end=Date.now()+(+process.env.T||50)*1000;
for(let i=0;i<+n&&Date.now()<end;i++){const g=D.start(Q),seen=new Map(),mv=[];let t=0;const x={o:0,freed:0,sword:0,al:0};
 while(t<160){const L=D.manner(Q,lv),r=!g.turn?D.think(g,{depth:+(process.env.HD||2),slack:+(process.env.HS||40),avoid:seen,eyes}):D.plot(g,{...L,...(L.ms?{ms:+fms}:{}),assMs:+fms},seen);D.play(g,r.move);mv.push(r.move);t++;const k=D.key(g);seen.set(k,(seen.get(k)||0)+1);const T=Math.ceil(t/2);if(!x.freed&&D.has(g,iA))x.freed=T;if(!x.sword&&D.has(g,iS))x.sword=T;if(!x.al&&g.lifted)x.al=T;if(x.o=D.over(g))break}
 x.t=Math.ceil(t/2);x.mv=mv;out.push(x)}
const N=out.length,p=f=>Math.round(out.filter(f).length/N*100)+'%',med=a=>a.sort((x,y)=>x-y)[a.length>>1];
console.log(file.split('/').pop().padEnd(9),lv.padEnd(6),plan.padEnd(6),'n',N,'win',p(x=>x.o>0),'open',p(x=>!x.o),'| turns',med(out.filter(x=>x.o>0).map(x=>x.t)),'lost at',med(out.filter(x=>x.o<0).map(x=>x.t)),'sword',med(out.filter(x=>x.sword).map(x=>x.sword)),p(x=>x.sword),'freed',med(out.filter(x=>x.freed).map(x=>x.freed)),p(x=>x.freed),'alarm',med(out.filter(x=>x.al).map(x=>x.al)),p(x=>x.al),'fallen');
if(process.env.SAVE){const w=out.filter(x=>x.o>0).sort((a,b)=>a.t-b.t);if(w[0])fs.writeFileSync(process.env.SAVE,JSON.stringify(w[w.length>>1].mv))}
if(process.env.SHOW)for(const x of out.filter(x=>!x.o).slice(0,2)){const g=D.start(Q);x.mv.forEach(m=>D.play(g,m));console.log('got',g.got.toString(2),'lifted',g.lifted);const L='.WAZsnaL....·Gx';for(let r=0;r<11;r++)console.log([...Array(11)].map((_,c)=>{const s=r*11+c;return D.isOpen(s)?(g.b[s]?L[g.b[s]]:'.'):' '}).join(''))}

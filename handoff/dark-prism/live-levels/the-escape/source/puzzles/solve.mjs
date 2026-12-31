// node solve.mjs puzzle.json [seconds] [show]  : ways through a puzzle. FIRST=sword|archer CALM=1 (no fight) GHOST=1 (never seen) ONE=1 (stop at the first) WT=1.6 (how greedy)
import fs from 'fs';import {fileURLToPath} from 'url';
export async function engine(){const T='/tmp/sv'+process.pid+'.mjs';fs.writeFileSync(T,fs.readFileSync(process.env.ENG||'/home/claude/devan707/prismchess/src/quests/frame/engine.js','utf8').replace('const ready = (got, i) => {','const FORCE = { f: null }; const ready = (got, i) => { if (FORCE.f && FORCE.f(got, i)) return false;').replace('key, score, has,','key, score, has, trek, FORCE, hash2: g => { hash(g); return (h1 >>> 0) * 1048576 + (h2 >>> 12); },'));const m=await import(T);fs.unlinkSync(T);return m.Dungeon}
export function solve(D,Q,{level,secs=20,first,calm,ghost,one,wt=1.6,keep=false,cap=60}={}){
 const start=D.start(Q,level),TH=D.THINGS,iS=TH.findIndex(t=>t.arms),iA=TH.findIndex(t=>t.frees),iP=TH.findIndex(t=>t.loud),K=D.GUARDS.length;
 const dD=D.dist[D.DOOR],cA=TH[iA].cell,W=D.WAR,A=D.ARC,cells=D.cells;
 const rest=g=>{let h=0;for(const s of cells){const p=g.b[s];if(!p||p>3)continue;if(p===W){h+=D.trek(g,s)/2;for(let i=0;i<TH.length;i++)if(!(g.got>>i&1))h+=.4}else h+=dD[s]/2}if(!(g.got>>iA&1))h+=dD[cA]/2;return h};
 const seen=new Map(),found={},Bk=[],end=Date.now()+secs*1000;let n=0,dead=0,fi=0;const push=(e,f)=>{(Bk[f]??=[]).push(e)};push({g:start,f:0,t:0,p:null},0);const men=g=>{let c=0;for(let i=0;i<K;i++)if(g.men[i*6]>=0)c++;return c};
 const name=f=>(f&4?'sword first':'Archer first')+', '+(f&1?'fights':'no fight')+', '+(f&2?'seen':'never seen');let tick=0;
 out:for(;fi<600;fi++){const q=Bk[fi];if(!q)continue;for(let qi=0;qi<q.length;qi++){if((++tick&63)===0&&Date.now()>end)break out;const s=q[qi],turn=s.t+1;if(turn>cap)continue;const alive=men(s.g),done=new Set();
  for(const m of D.moves(s.g)){const from=m&127,to=m>>7&127,mid=m>>14&127,k0=m>>21&3;if(k0===0&&(mid===127||!s.g.b[mid])){const id=from*128+to;if(done.has(id))continue;done.add(id)}
   const g=D.clone(s.g);D.play(g,m);let f=s.f,newly=0;for(let i=0;i<K;i++)if(g.men[i*6]>=0&&g.men[i*6+2]===1&&s.g.men[i*6+2]!==1)newly++;const killed=men(g)<alive;if(killed)f|=1;
   const pry=iP>=0&&(g.got>>iP&1)&&!(s.g.got>>iP&1);if(newly>(pry||killed?1:0))f|=2;if(!(f&12)){if(g.got>>iS&1)f|=4;else if(g.got>>iA&1)f|=8}
   if(calm&&f&1||ghost&&f&2||first==='archer'&&f&4&&!(s.f&8)||first==='sword'&&f&8&&!(s.f&4))continue;
   let o=D.over(g);if(!o){D.play(g,D.moves(g)[0]);o=D.over(g)}if(o<0){dead++;continue}
   const e={g,f,t:turn,p:keep?s:null,m};if(o>0){const k=name(f);if(!found[k]||found[k].turns>turn)found[k]={turns:turn,end:e};if(one)break out;continue}
   const k=D.hash2(g)*16+f,old=seen.get(k);if(old!==undefined&&old<=turn)continue;seen.set(k,turn);n++;push(e,Math.max(fi,Math.round((turn+wt*rest(g))*2)))}}Bk[fi]=null}
 return {found,n,dead,all:fi>=600}}
export const path=v=>{const st=[];for(let e=v.end;e;e=e.p)st.push(e);return st.reverse()};
if(process.argv[1]===fileURLToPath(import.meta.url)){const D=await engine(),[file,secs='20',show]=process.argv.slice(2),E=process.env,Q=JSON.parse(fs.readFileSync(file.endsWith('.json')?file:file+'.json'));
 const r=solve(D,Q,{level:E.LEVEL,secs:+secs,first:E.FIRST,calm:E.CALM,ghost:E.GHOST,one:E.ONE,wt:+(E.WT||1.6),keep:!!show});
 console.log(file,E.LEVEL||'',E.FIRST||'any',E.CALM?'no fight':'',E.GHOST?'ghost':'','| positions',r.n,r.all?'ALL':'stopped','|',Object.entries(r.found).map(([k,v])=>v.turns+' '+k).join(' ; ')||'none found');
 if(show){const L=' WAZsnaL.....Gx',F=D.FLOOR;for(const [i,e] of path(Object.values(r.found)[0]).entries()){const g=e.g,lit=new Set();D.GUARDS.forEach((_,i)=>D.light(g,i).forEach(t=>lit.add(t)));console.log('-- turn',i,'guards',D.GUARDS.map((_,i)=>['·','!','C','b'][g.men[i*6+2]]??'').join(''));console.log(F.map.map((r,y)=>[...r.padEnd(11)].map((ch,x)=>{const s=y*11+x;return !D.isOpen(s)?ch:g.b[s]?L[g.b[s]]:lit.has(s)?'+':/[bwykl]/.test(ch)&&D.THINGS.some((t,i)=>t.s===s&&!D.has(g,i))?ch:'.'}).join('')).slice(0,11).join('\n'))}}}

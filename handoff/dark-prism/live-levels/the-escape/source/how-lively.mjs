// node lab.mjs quest.json|raid level seconds [HD HS]  : plays and measures how lively the turns are. Practice only, changes nothing in the game.
import fs from 'fs';
let src=fs.readFileSync('/home/claude/devan707/prismchess/src/quests/frame/engine.js','utf8');
const rep=(a,b,n=1)=>{if(src.split(a).length-1!==n)throw Error((src.split(a).length-1)+' x '+a);src=src.split(a).join(b)};
rep("got: 0, out: 0 });","got: 0, out: 0, n: 0 });");rep("z.out = a.out; return z;","z.out = a.out; z.n = a.n; return z;");
// the alarm: any guard falling. waves: a new guard by the gate every so many enemy turns. held: a guard carries the thing
rep("    if (ESCAPE) {\n      if (k === MOVE && p <= 3)","    if (ESCAPE) {\n      for (let i = 0; i < THINGS.length; i++) if (THINGS[i].held && !has(g, i) && !cells.some(s => g.b[s] === LETTER[THINGS[i].held])) g.got |= 1 << i;\n      if (k === MOVE && p <= 3)");
rep("if (!g.lifted) { let foes = 0; for (const s of cells) if (g.b[s] > 3) foes++; if (foes < FOES) g.lifted = 1; }","let foes = 0; for (const s of cells) if (g.b[s] > 3) foes++;\n      const W = now.quest.waves; if (W && g.turn === 1 && ++g.n >= W.from && (g.n - W.from) % W.every === 0 && foes < W.most) arrive(g, { piece: W.pieces[((g.n - W.from) / W.every | 0) % W.pieces.length], at: W.at });\n      if (!g.lifted) { if (g.turn === 0 && foes < FOES + (W && g.n >= W.from ? 1 + ((g.n - W.from) / W.every | 0) : 0)) g.lifted = 1; }");
rep("function arrive(g) {\n    const e = guest(now.quest);","function arrive(g, e = guest(now.quest)) {");src=src.replace("function arrive(g, e = guest(now.quest)) { if (!e) return;","function arrive(g, e = guest(now.quest)) { if (!e) return;");
rep("const t = THINGS[i].s;","const t = THINGS[i].s;",src.split("const t = THINGS[i].s;").length-1);
rep("THING[t.s] = i; if","if (!t.held) THING[t.s] = i; if");
rep("const trek = (g, s) => ahead(g.got, s);","const HELD = () => { let m = 0; THINGS.forEach((t, i) => { if (t.held) m |= 1 << i; }); return m; };\n  const trek = (g, s) => ahead(g.got | HELD(), s);");
rep("    for (let p = 1; p <= 3; p++) if (g.out >> p & 1) v += 260;","    for (let p = 1; p <= 3; p++) if (g.out >> p & 1) v += 260;\n    for (let i = 0; i < THINGS.length; i++) if (THINGS[i].held && !has(g, i)) { let d = 30; for (const s of cells) if (g.b[s] === LETTER[THINGS[i].held]) for (let j = 0; j < n; j++) if (dist[s][heroAt[j]] < d) d = dist[s][heroAt[j]]; v -= 150 + d * 18; }");
const T='/tmp/lab'+process.pid+'.mjs';fs.writeFileSync(T,src);const {Dungeon:D}=await import(T);fs.unlinkSync(T);
const [file,lv='normal',secs='40',HD='3',HS='30']=process.argv.slice(2);
let Q;if(file==='raid'){fs.copyFileSync('/home/claude/devan707/prismchess/src/quests/frame/dungeons.js','/tmp/ld'+process.pid+'.mjs');Q=(await import('/tmp/ld'+process.pid+'.mjs')).DUNGEONS[0]}else Q=JSON.parse(fs.readFileSync(file));
const S={turns:0,one:0,few:0,quiet:0,walk:0,threat:0,attack:0,two:0,cap:0,lost:0,choices:0},W=[],G=[],runs=[];let win=0,open=0,N=0;const end=Date.now()+secs*1000;
const caught=g=>{const z=D.clone(g);z.turn=1;return D.moves(z,true).filter(m=>{const d=D.dec(m);return z.b[d.to]&&z.b[d.to]<=3||d.mid>=0&&D.kindOf(z.b[d.from])!==D.ASS&&z.b[d.mid]&&z.b[d.mid]<=3}).length};
while(Date.now()<end&&N<200){const g=D.start(Q),seen=new Map();let t=0,o=0,run=0,best=0,h=0;
 while(t<140&&Date.now()<end+8000){let m;if(!g.turn){h++;S.turns++;const all=new Set();const L=D.moves(g);
   const pick=D.think(g,{depth:+HD,slack:+HS,avoid:seen});m=pick.move;D.think(g,{depth:+HD,slack:45,all});
   const ends=new Set([...all].map(x=>{const d=D.dec(x);return d.from+','+d.to+','+d.kind}));if(ends.size===1)S.one++;if(ends.size<=3)S.few++;S.choices+=ends.size;
   const th=caught(g)>0,at=D.moves(g,true).some(x=>{const d=D.dec(x);return g.b[d.to]>3||d.mid>=0&&g.b[d.mid]>3});let near=false;if(!th&&!at)for(const x of L)if(caught(D.play(D.clone(g),x))){near=true;break}
   if(th)S.threat++;if(at)S.attack++;const quiet=!th&&!at&&!near;if(quiet){S.quiet++;run++;if(run>best)best=run}else run=0;
   const d=D.dec(m),foes=D.cells.filter(s=>g.b[s]>3).length;const got=g.got,lift=g.chest;const heroes=D.cells.filter(s=>g.b[s]&&g.b[s]<=3).length;if(heroes>1)S.two++;
   D.play(g,m);const f2=D.cells.filter(s=>g.b[s]>3).length;const took=f2<foes;if(took)S.cap++;if(!took&&!th&&!at&&g.got===got&&!D.over(g))S.walk++;
  }else{const M=D.manner(Q,lv);m=D.plot(g,{...M,...(M.ms?{ms:120}:{}),...(M.assMs?{assMs:120}:{})},seen).move;D.play(g,m)}
  t++;const k=D.key(g);seen.set(k,(seen.get(k)||0)+1);if(o=D.over(g))break}
 if(Date.now()>=end+8000)break;N++;if(o>0)win++;if(!o)open++;G.push(h);runs.push(best)}
const med=a=>a.sort((x,y)=>x-y)[a.length>>1],pc=x=>String(Math.round(x/S.turns*100)).padStart(3)+'%';
console.log(file.replace('.json','').padEnd(8),lv.padEnd(6),'n',String(N).padStart(3),'win',String(Math.round(win/N*100)).padStart(3)+'%','open',open,'| turns',med(G),'| only one good move',pc(S.one),'| nobody near',pc(S.quiet),'(longest',med(runs)+')','| plain walking',pc(S.walk),'| you can be taken',pc(S.threat),'| you can take',pc(S.attack),'| 2+ heroes',pc(S.two),'| captures a game',(S.cap/N).toFixed(1),'| good choices',(S.choices/S.turns).toFixed(1));

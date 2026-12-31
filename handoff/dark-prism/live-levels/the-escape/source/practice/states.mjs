import {Dungeon as D} from './engine.mjs'; import fs from 'fs';
const Q=JSON.parse(fs.readFileSync('f.json')); const S=(r,c)=>r*11+c;
const out={};
const snap=(name,g,sel,turn)=>{const p=[];for(const s of D.cells)if(g.b[s])p.push([s/11|0,s%11,g.b[s]]);const mk=[];if(sel>=0){const l=[];D.movesFrom(g,sel,l);const seen={};for(const n of l){const m=D.dec(n);if(g.b[sel]===1&&m.mid>=0)continue;if(seen[m.to])continue;seen[m.to]=1;mk.push([m.to/11|0,m.to%11,m.kind===1?'s':g.b[m.to]?'c':m.to===D.LOCK&&!g.freed||m.to===D.DOOR?'g':'m'])}}
 const risk=[];for(const s of D.cells){const h=D.clone(g);h.turn=1;const was=h.b[s];if(sel>=0)h.b[sel]=0;h.b[s]=2;const q=[];for(const f of D.cells)if(h.b[f]>3&&f!==s)D.movesFrom(h,f,q,true);if(q.some(n=>D.dec(n).to===s))risk.push([s/11|0,s%11])}
 out[name]={p,mk,risk,sel:sel>=0?[sel/11|0,sel%11]:null,turn,freed:g.freed,lifted:g.lifted}};
const g=D.start(Q);
const hero=(a,b,...c)=>{const l=D.moves(g).filter(n=>{const m=D.dec(n);return m.from===a&&m.to===b&&(c[0]!==undefined?m.kind===c[0]:true)});if(!l.length)throw 'no '+[a/11|0,a%11,b/11|0,b%11];l.sort((x,y)=>(D.dec(x).mid<0?0:1)-(D.dec(y).mid<0?0:1));D.play(g,l[0]);const f=D.moves(g);const r=g.lifted?D.plot(g,{...D.LEVELS.normal,assMs:400}):{move:f[0]};const d=D.dec(r.move);D.play(g,r.move);console.log('foe',[d.from/11|0,d.from%11,d.to/11|0,d.to%11],'lifted',g.lifted,'over',D.over(g))};
snap('alone',g,S(10,5),1);
hero(S(10,5),S(8,5));hero(S(8,5),S(6,7));hero(S(6,7),S(7,5));hero(S(7,5),S(5,3));hero(S(5,3),S(4,3));
snap('before',g,S(4,3),6);
hero(S(4,3),S(3,2));snap('freed',g,-1,7);
hero(S(2,2),S(4,2));hero(S(3,2),S(4,1));hero(S(4,1),S(3,2));hero(S(4,2),S(5,3));hero(S(3,2),S(4,3));
snap('together',g,S(5,3),12);
hero(S(5,3),S(3,5),1);snap('alarm',g,-1,13);
fs.writeFileSync('g12.json','{}');
// go on with the computer playing the heroes
for(let i=0;i<14&&!D.over(g);i++){const r=D.think(g,{depth:4,slack:0,rnd:()=>0});const d=D.dec(r.move);D.play(g,r.move);console.log('HERO',[d.from/11|0,d.from%11,d.to/11|0,d.to%11],d.kind);if(D.over(g))break;const e=D.plot(g,{...D.LEVELS.normal,assMs:400});const x=D.dec(e.move);D.play(g,e.move);console.log(' foe',[x.from/11|0,x.from%11,x.to/11|0,x.to%11],x.kind,'lifted',g.lifted);snap('t'+(14+i),g,-1,14+i)}
console.log(D.over(g));
fs.writeFileSync('states.json',JSON.stringify(out));
for(const k in out)console.log(k,JSON.stringify(out[k].p));

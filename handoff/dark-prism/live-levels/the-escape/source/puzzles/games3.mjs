// Won games for the tests: the careful computer player on each level of the real quest file, plus how each level goes
import fs from 'fs';process.env.LIB='1';const lv=process.argv[2],secs=+process.argv[3]||40;process.argv[2]='1';const {D}=await import('./gen.mjs');
fs.copyFileSync('/home/claude/devan707/prismchess/src/quests/frame/dungeons.js','/tmp/dg'+process.pid+'.mjs');const {DUNGEONS}=await import('/tmp/dg'+process.pid+'.mjs');const Q=DUNGEONS.find(q=>q.id==='the-escape');
let best=null,N=0,w=0,l=0;const end=Date.now()+secs*1000;
while(Date.now()<end){const g=D.start(Q,lv),seen=new Map(),past=[];let o=0,h=0;while(h++<60){const p=D.think(g,{depth:5,slack:30,avoid:seen});if(!p)break;D.play(g,p.move);past.push(p.move);if(o=D.over(g))break;const a=D.moves(g)[0];D.play(g,a);past.push(a);if(o=D.over(g))break;const k=D.key(g);seen.set(k,(seen.get(k)||0)+1)}N++;if(o>0){w++;if(!best||past.length<best.length)best=past}if(o<0)l++}
console.log(lv,'games',N,'won',w,'lost',l,'shortest',best&&Math.ceil(best.length/2),'check',best&&D.check(Q,best,lv));fs.writeFileSync('v3-'+lv+'.json',JSON.stringify(best));

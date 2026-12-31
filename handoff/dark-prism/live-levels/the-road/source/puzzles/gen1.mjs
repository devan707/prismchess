// random maps for part 1, judged by three ways of playing. node gen1.mjs seed secs
import fs from 'fs';import {execFileSync} from 'child_process';import {rng} from './real.mjs';
const[,,seed,secs]=process.argv,r=rng(+seed*7919+1),R=n=>Math.floor(r()*n),t0=Date.now();
while(Date.now()-t0<secs*1000){const H=13,g=Array.from({length:H},()=>Array(7).fill('.'));g[0][3]='u';
 for(let y=1;y<10;y++){const k=y%2===0?2+R(3):R(2);for(let i=0;i<k;i++)g[y][R(7)]=r()<.5?'T':'R'}
 for(let y=0;y<H;y++){if(r()<.7)g[y][0]='T';if(r()<.7)g[y][6]='T'}
 g[10][3]='t';g[11][2]='A';g[11][3]='W';for(const[y,x]of[[10,2],[10,4],[9,3],[11,4],[1,3]])if(!'tAW'.includes(g[y][x]))g[y][x]='.';
 let n=2+R(3);for(let z=0;z<60&&n;z++){const y=2+R(6),x=R(7);if(g[y][x]==='.'){g[y][x]='h';n--}}
 const o={fuel:16+2*R(3),pack:[3,4,6,8][R(4)],pmax:2+R(4)},map=g.map(l=>l.join('')),res={};let bad=0;
 for(const s of['pair','apart','dark']){try{const out=execFileSync('node',['pbot.mjs','X',JSON.stringify(o),s,'16','.03','.95'],{env:{...process.env,PW:'6',XMAP:map.join('/')},timeout:25000,stdio:['ignore','pipe','ignore']}).toString();res[s]=+out.match(/won (\d+)%/)[1]}catch{bad=1;break}if(s==='pair'&&res.pair<55){bad=1;break}}
 if(!bad)fs.appendFileSync('gen1.txt',[res.pair-Math.max(res.apart,res.dark),JSON.stringify(res),JSON.stringify(o),map.join('/')].join('\t')+'\n')}

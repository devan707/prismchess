// node sim.js level stun games seed pdepth pslack : throne room with the king on one knee for the first turns
const C=require("/home/user/throne/page/engine.js")();const [,,lv,st,n,seed,pd=2,ps=40]=process.argv;let r=+seed*7919+1;const rnd=()=>(r=(r*1103515245+12345)&0x7fffffff)/0x7fffffff;
let win=0,turns=0,first=[];C.level(lv,1);const how={depth:C.L.depth,slack:C.L.slack};
for(let i=0;i<n;i++){const g=C.start();g.stun[3]=+st;const seen={};let t=0,k=-1;for(;t<120&&!C.over(g);t++){const mine=!g.turn;const m=C.think(g,mine?{depth:+pd,slack:+ps}:how,seen,rnd);if(mine&&m&&m.p===3&&k<0)k=t/2+1;C.play(g,m);const y=C.key(g);seen[y]=(seen[y]||0)+1}
if(C.over(g)>0)win++;turns+=t/2;if(k>0)first.push(k)}
console.log(JSON.stringify({lv,st:+st,n:+n,win,turns:+(turns/n).toFixed(1),kingMovedIn:first.length,firstKing:+(first.reduce((a,b)=>a+b,0)/Math.max(1,first.length)).toFixed(1)}));

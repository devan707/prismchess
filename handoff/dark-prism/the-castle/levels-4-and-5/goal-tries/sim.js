// node sim.js level variant games seed [pdepth pslack]   variants: now, wait (no shot, still there a turn later), dash (reaching it wins)
const C=require("./engine.js")();const [,,lv,v,n,seed,pd=2,ps=40]=process.argv;let r=+seed*7919+1;const rnd=()=>(r=(r*1103515245+12345)&0x7fffffff)/0x7fffffff;
const X={now:{},wait:{shoot:0},dash:{shoot:0,dash:1}}[v]||JSON.parse(v);C.level({...C.LEVELS[lv][1],...X},1);const how={depth:C.L.depth,slack:C.L.slack};const T0=Date.now();
let win=0,N=0,ts=[],who={},lost={};for(let i=0;i<n&&Date.now()-T0<50000;i++){N++;const g=C.start(),seen={};let t=0;for(;t<160&&!C.over(g);t++){const mine=!g.turn,m=C.think(g,mine?{depth:+pd,slack:+ps}:how,seen,rnd);if(mine&&m)who[m.p+(m.k===2?"s":"")]=(who[m.p+(m.k===2?"s":"")]||0)+1;C.play(g,m);const y=C.key(g);seen[y]=(seen[y]||0)+1}
if(C.over(g)>0){win++;ts.push(t/2)}else lost[C.over(g)<0?"taken":"draw"]=(lost[C.over(g)<0?"taken":"draw"]||0)+1}
ts.sort((a,b)=>a-b);const all=Object.values(who).reduce((a,b)=>a+b,0);console.log(lv,v,"games",N,"won",(100*win/N).toFixed(0)+"%","turns min/mid",ts[0],ts[ts.length>>1],JSON.stringify(lost),"moves %",Object.entries(who).map(([k,x])=>k+":"+Math.round(100*x/all)).join(" "));

// a careful player (looks ahead) up to the rescue. node good.mjs level N '{hunt}' seed noise depth
import {D,Q,careful,rng} from './real.mjs';import {quest} from './maps.mjs';const [,,l,N,nm='-',ov='{}',seed=3,noise=4,dep=1]=process.argv,R=rng(+seed);
const QQ=quest(l,nm,JSON.parse(ov));const S={n:0,sav:0,got:0,t2:0,left:0,turn:0,dang:0,turns:0,bad:0,fin:0,lit:0,took:0},t0=Date.now();
for(let k=0;k<+N&&Date.now()-t0<50000;k++){S.n++;const g=D.start(QQ,l),o={careful:1,noise:+noise,width:4,n:+dep,been:new Map()};let t=0,got=0;
 while(D.act(g)<2&&!D.over(g)&&t<60){S.turns++;if(!D.dark(g)){if(D.threats(g).size)S.dang++;let b=0;const M=D.moves(g);for(const m of M){const z=D.play(D.clone(g),m);if(D.over(z)<0||!D.over(z)&&D.threats(z).size)b++}S.bad+=b/M.length}
  const f=Math.max(D.lamp(g,1),D.lamp(g,2));D.play(g,careful(g,o,R));t++;if(!got&&D.torch(g,D.NEXT)<0&&!D.wind(g)){got=t;S.got++;S.t2+=t;S.left+=f}
  const q=D.cells.filter(s=>g.b[s]&&g.b[s]<=3).map(s=>g.b[s]+':'+s).join();o.been.set(q,(o.been.get(q)||0)+1);if(!D.over(g))D.play(g,D.moves(g)[0])}
 S.took+=D.tale(g).took;if(D.over(g)<0)S.fin++;if(D.act(g)>1){S.sav++;S.turn+=D.tale(g).turn}}
const p=x=>Math.round(100*x/S.n)+'%',a=(x,n)=>(x/Math.max(1,n)).toFixed(1);console.log(l,nm,ov,`games ${S.n} saved ${p(S.sav)} | closer torch ${p(S.got)} on turn ${a(S.t2,S.got)} with ${a(S.left,S.got)} left lost ${p(S.fin)} | saved turn ${a(S.turn,S.sav)} | in danger ${(S.dang/S.turns).toFixed(2)} losing moves ${(S.bad/S.turns).toFixed(2)} hounds killed ${a(S.took,S.n)}`);

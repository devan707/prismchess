// The last stretch: from the last torch to the river, then two rounds in the dark. node last.mjs '{"light":14,"start":4,"every":3,"max":6,"kill":20,"rows":10}' games bot
import {D,Q,rng} from './real.mjs';
const o={light:14,start:4,every:0,max:6,kill:20,rows:10,rounds:2,slow:0,total:0,dart:0,shield:1,...JSON.parse(process.argv[2]??'{}')},N=+(process.argv[3]??100),bot=process.argv[4]??'usual';
const B={beginner:{noise:16,slip:.1,see:.8,deep:0},usual:{noise:7,slip:.04,see:.93,deep:0},careful:{noise:2,slip:0,see:1,deep:1}}[bot];
const TOP=["    D  ","~~~~=~~","~~~~=~~","~~~~=~~","T......",".....R.","......T"],MID=["TT...TT",".......","T....R.",".R.....","......T","T......","...R...",".....T.","T......","......."].slice(0,o.rows);
const base=o.stand?["    D  ","~~~~=~~","~~~~=~~","~~~~=~~","T......","...t.R.","..W.A.T",".......","T......",".R.....",".......","......T","T......","......."]:[...TOP,...MID,"...t...","..W.A..",".......","T.....T",".......","......."],spots=[[-1,1],[-1,5],[-2,3],[0,0],[0,6],[-3,2],[-3,4],[1,3]];
const at=spots.slice(0,o.start).map(([r,c])=>[base.length-1+Math.min(0,r)-(r>0?3:0),c]);if(o.stand){at.length=0;[[9,3],[8,5],[8,2],[10,1],[10,5],[11,3],[12,1],[12,5]].slice(0,o.start).forEach(q=>at.push(q))}const m=base.map((l,r)=>[...l].map((x,c)=>at.some(q=>q[0]===r&&q[1]===c)?'h':x).join(''));
if(!o.shield)m[0]='S   D  ';const q={...Q,levels:undefined,...(o.shield?{things:[]}:{}),map:m,hunt:{...D.drawn(Q,'normal').hunt,jailer:undefined,bolt:0,walk:0,save:99,start:900,every:900,then:900,ring:0,quiet:1,flame:2,far:99,fuel:o.light,cap:0,pack:o.every?{from:1,every:o.every,max:o.max,cols:[1,3,5,2,4]}:undefined}};
const R=rng(5),BANK=o.bank??5,H=g=>D.cells.filter(s=>g.b[s]===1||g.b[s]===2),row=s=>s/7|0,dogs=g=>g.tale[1],lamp=g=>Math.max(D.lamp(g,1),D.lamp(g,2)),gap=(a,b)=>Math.max(Math.abs(row(a)-row(b)),Math.abs(a%7-b%7));
const D0=[0,1,2,3,4,5,6].map(c=>BANK*7+c).filter(s=>D.isOpen?true:true);
const need=s=>Math.max(0,row(s)-BANK);
function val(g){if(g.lost||D.over(g)<0||H(g).length<2)return -1e5;const h=H(g),l=lamp(g);const there=h.every(s=>row(s)<=BANK+1);let v=-(there?o.kill:o.road??3)*dogs(g);const w=need(h[0])+need(h[1]);const carry=h.find(s=>D.lamp(g,g.b[s])>0);
 if(l>0){for(const s of h){const n=need(s)*(s===carry?1:.55);v-=7*n}const turns=(carry!==undefined?need(carry):0)+Math.max(...h.map(s=>s===carry?0:Math.ceil(need(s)/2)));if(turns>l)v-=14*(turns-l);v-=3*Math.max(0,gap(h[0],h[1])-1);if(gap(h[0],h[1])>1)v-=20}
 else{if(g.tale[3]<3&&!g.taken)v-=0;for(const s of h){v-=9*need(s);for(let i=0;i<g.tale[1];i++){const d=gap(s,g.pack[i*2]);if(d<=2)v-=g.pack[i*2+1]?30:14;else if(d===3)v-=5}}}
 if(!dogs(g)&&0)v+=0;return v}
const near8=(a,b)=>gap(a,b)===1;const lit1=(g,s)=>H(g).some(h=>D.lamp(g,g.b[h])>0&&gap(h,s)<=1);
// arrivals: `total` hounds in all, one a turn at the edge while fewer than `max` are there
const come=g=>{if(!o.total||g.came>=o.total||dogs(g)>=o.max)return;const far=[...D.cells].filter(s=>row(s)>=7&&!g.b[s]&&H(g).every(h=>gap(h,s)>=4)&&H(g).some(h=>gap(h,s)<=6)).sort((a,b)=>(a*7+g.tale[3]*13)%11-(b*7+g.tale[3]*13)%11);const s=far[0];if(s===undefined)return;g.b[s]=15;g.pack.set([s,0],g.tale[1]++*2);g.came++};
const enemy=g=>{let bite=false;if(o.dart&&!o.tease&&g.dart>=0&&g.b[g.dart]===15&&lamp(g)>0){const h=H(g).find(h=>near8(h,g.dart));if(h!==undefined){bite=true}}
 if(bite){g.lost=1;return g}const came=g.came;D.play(g,D.moves(g)[0]);g.came=came;g.dart=-1;if(!D.over(g)){come(g);
 if(o.dart&&g.tale[3]%o.dart===0&&lamp(g)>0&&H(g).every(s=>row(s)<=BANK+2)){let b=null,v=99;for(let i=0;i<g.tale[1];i++){const s=g.pack[i*2];for(const t of D.near[s])if(t>=0&&!g.b[t]&&row(t)>3&&H(g).some(h=>near8(h,t))){const x=Math.min(...H(g).map(h=>gap(h,s)))+i*.01+t*.0001;if(x<v){v=x;b=[i,s,t]}}}if(b){const[i,s,t]=b;g.b[s]=0;g.b[t]=15;g.pack[i*2]=t;g.pack[i*2+1]=0;g.dart=t}}}return g};
const cl=g=>{const z=D.clone(g);z.came=g.came;z.dart=g.dart??-1;return z};
const next=(g,m)=>{const z=cl(g);const c=z.came,d=z.dart;D.play(z,m);z.came=c;z.dart=d;return D.over(z)?z:enemy(z)};
function pick(g){const L=D.moves(g);if(R()<B.slip)return L[R()*L.length|0];let b=null,v=-1e9;const all=L.map(m=>{const z=next(g,m);let x=val(z);if(x<-5e4&&R()>B.see)x=val(D.play(cl(g),m));return[x,m,z]}).sort((a,b)=>b[0]-a[0]);
 for(const[x0,m,z]of B.deep?all.slice(0,10):all){let x=x0;if(B.deep&&x0>-5e4){x=-1e9;for(const n of D.moves(z)){const y=val(next(z,n));if(y>x)x=y}}x+=R()*B.noise;if(x>v){v=x;b=m}}return b}
const res={win:0,light:0,dark:0,late:0},left={},T0=Date.now();let atd1=0,k0=0,ks=0,kr=0;let kills=0,atd=0,n=0,wleft=0;
for(let i=0;i<N&&Date.now()-T0<50000;i++){n++;let g=D.start(q),dk=0,arr=0;g.came=o.start;g.dart=-1;let start0=0,seen=0,end='';for(let t=0;t<60;t++){const m=t<o.slow+2&&t>=2?D.moves(g).at(-1):pick(g);D.play(g,m);if(D.over(g)){end='light';break}const b4=lamp(g)>0||t<3&&g.tale[9];enemy(g);if(!arr&&H(g).length>1&&H(g).every(s=>row(s)<=BANK+1)){arr=1;wleft+=Math.max(0,lamp(g));atd1++;k0=g.came-dogs(g)}
  if(g.lost||D.over(g)||H(g).length<2){end=dk?'dark':'light';break}
  if(!(lamp(g)>0)&&D.torch(g,D.cells.find(s=>q.map[row(s)][s%7]==='t'))<0){if(!dk){dk=1;seen=dogs(g);ks+=g.came-seen;kr++;atd+=seen;left[seen]??=[0,0];left[seen][1]++}else dk++;if(dk>o.rounds&&H(g).every(s=>row(s)<=BANK+1)){end='win';break}if(dk>12){end='late';break}}
 }
 res[end||'late']++;if(end==='win')left[seen][0]++}
if(process.argv[5]==='map')console.log(m.join('\n'));
console.log(JSON.stringify(o),bot,`won ${Math.round(100*res.win/n)}% of ${n}, lost in the light ${Math.round(100*res.light/n)} in the dark ${Math.round(100*res.dark/n)} late ${res.late} | light left at the bridge ${(wleft/atd1).toFixed(1)}, killed before dark ${(ks/kr).toFixed(1)}, left ${(atd/kr).toFixed(1)} | hounds left when it goes dark: won/games`,Object.entries(left).map(([k,v])=>k+':'+v.join('/')).join(' '));

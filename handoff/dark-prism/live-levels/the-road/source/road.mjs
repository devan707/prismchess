// The Road, a rough copy to try rules on. Not the game's code.
// Drawing: . ground  # tree or rock (blocks everything)  ~ river (blocks walking, arrows fly)  b broken bridge  D far bank, the way out
//          W Warrior  A Archer  S the shield on the wagon  w wagon (blocks)  s wagon guard's first square
export const DR=[-1,-1,0,1,1,1,0,-1],DC=[0,1,1,1,0,-1,-1,-1];
export function quest(Q){
  const H=Q.map.length,W=Math.max(...Q.map.map(l=>l.length)),N=H*W,ch=i=>Q.map[i/W|0][i%W]??' ';
  const at=(r,c)=>r*W+c,near=[],solid=new Uint8Array(N),water=new Uint8Array(N);let start={},shield=-1,door=-1;
  for(let i=0;i<N;i++){const c=ch(i);solid[i]=c==='#'||c===' '||c==='w'?1:0;water[i]=c==='~'?1:c==='b'?2:0;if(c==='W'||c==='A')start[c]=i;if(c==='S')shield=i;if(c==='D')door=i;}
  for(let i=0;i<N;i++){const n=[];for(let d=0;d<8;d++){const r=(i/W|0)+DR[d],c=i%W+DC[d];n.push(r>=0&&r<H&&c>=0&&c<W?at(r,c):-1)}near.push(n)}
  const bridgeUp=g=>g.act===2;
  const walk=(g,t)=>t>=0&&!solid[t]&&(water[t]===0||water[t]===2&&bridgeUp(g))&&(t!==door||bridgeUp(g));
  // hounds may run onto the bridge, never onto the far bank
  const hwalk=(g,t)=>walk(g,t)&&t!==door;
  const L=Q.run??99;
  // walking distance for heroes with the bridge up
  const dist=(to,pass)=>{const D=new Uint8Array(N).fill(99),q=[to];D[to]=0;for(let i=0;i<q.length;i++)for(let d=0;d<8;d++){const t=near[q[i]][d];if(t>=0&&D[t]===99&&pass(t)){D[t]=D[q[i]]+1;q.push(t)}}return D};
  const G2={act:2},toDoor=dist(door,t=>walk(G2,t)),toShield=shield>=0?dist(shield,t=>walk(G2,t)):null;
  const bank=Q.map.findIndex(l=>l.includes('b')); // unused rows above are river
  const gather=dist(door,t=>walk(G2,t));
  // RUNS[act][h][s]: straight runs a hound on s needs to stand on h
  const RUNS=[null,[],[],[],[]];
  function runs(g,h,big){const K=RUNS[g.act+(big?2:0)];if(K[h])return K[h];const D=new Uint8Array(N).fill(99),q=[h];D[h]=0;for(let i=0;i<q.length;i++)for(let d=0;d<8;d+=big?1:2){let t=near[q[i]][d];for(let k=1;k<=L&&hwalk(g,t);k++,t=near[t][d])if(D[t]===99){D[t]=D[q[i]]+1;q.push(t)}}return K[h]=D}
  const gd=Q.guards??[];
  function begin(){
    const g={W:start.W,A:start.A,Z:-3,sh:Q.shield0??0,f:0,hs:[],gs:gd.map(w=>({s:at(...w.walk[0]),k:0,d:w.look??0,m:0,last:-1,out:0})),t:0,act:1,left:Q.pack,took:0,over:0,flash:0,fell:null,wave:0,lit:0,bow:Q.bow?1:0,bz:0};
    return g}
  const clone=g=>({...g,hs:g.hs.map(h=>({...h})),gs:g.gs.map(h=>({...h}))});
  const hero=(g,t)=>g.W===t?'W':g.A===t?'A':g.Z===t?'Z':null;
  const foe=(g,t)=>g.hs.findIndex(h=>h.s===t);const gfoe=(g,t)=>g.gs.findIndex(h=>h.s===t);
  const free=(g,t)=>walk(g,t)&&!hero(g,t);
  /** The squares the Crossbowman's bolt crosses, straight down from the far bank, up to the first one in the way. */
  function bolt(g){const o=[];if(!g.bow||g.bz)return o;let t=near[door][4];for(let i=0;i<Q.bow&&t>=0&&!solid[t];i++,t=near[t][4]){o.push(t);if(hero(g,t)||foe(g,t)>=0||gfoe(g,t)>=0)break}return o}
  const covers=(g,d)=>{const x=(d+4-g.f+8)%8;return g.sh&&(x<=1||x===7)}; // something coming in direction d meets the shield
  // the guard's light: 1 ahead, then 3 wide
  function light(g,k){const o=g.gs[k],out=[];if(o.s<0||o.dz)return out;let row=[near[o.s][o.d]].filter(t=>t>=0&&!solid[t]);const far=Q.sight??2;for(let i=1;i<=far;i++){out.push(...row);const nx=[];for(const t of row)if(!hero(g,t)&&foe(g,t)<0)for(const e of [o.d,(o.d+1)%8,(o.d+7)%8]){const u=near[t][e];if(u>=0&&!solid[u]&&!out.includes(u)&&!nx.includes(u))nx.push(u)}row=nx}return out}
  const guardShield=(g,k,d)=>{const x=(d+4-g.gs[k].d+8)%8;return Q.gshield&&!g.gs[k].dz&&(x<=1||x===7)};
  function take(g,t,d){const i=foe(g,t);if(i>=0){if(g.hs[i].big)g.big=9;g.hs.splice(i,1);g.took++;return true}const k=gfoe(g,t);if(k>=0){g.gs[k].s=-1;return true}return false}
  const canTake=(g,t,d)=>foe(g,t)>=0&&(!g.hs[foe(g,t)].big||g.hs[foe(g,t)].dz>0)||gfoe(g,t)>=0&&!guardShield(g,gfoe(g,t),d);
  /** All moves: [hero, to, via, kind, dir]  kind 0 go 1 shoot 2 wait 3 flash */
  function moves(g){
    const out=[['-',-1,-1,2,0]];
    const enemy=t=>foe(g,t)>=0||gfoe(g,t)>=0;
    if(g.W>=0){const s=g.W;for(let d=0;d<8;d++){const a=near[s][d];if(!free(g,a)||enemy(a)&&!canTake(g,a,d))continue;out.push(['W',a,-1,0,d]);if(a===door||a===shield&&!g.sh)continue;
      for(let e=0;e<8;e++){const t=near[a][e];if(t===s){if(g.sh||enemy(a))out.push(['W',t,a,0,e]);continue}if(!free(g,t)||enemy(t)&&!canTake(g,t,e))continue;out.push(['W',t,a,0,e])}}}
    if(g.A>=0){const s=g.A;for(let d=0;d<8;d++){const a=near[s][d];if(free(g,a)&&(!enemy(a)||canTake(g,a,d)))out.push(['A',a,-1,0,d]);
      if(a<0||solid[a])continue;const t=near[a][d];if(t<0)continue;if(d&1){if(solid[t])continue;if(enemy(t)&&canTake(g,t,d))out.push(['A',t,-1,1,d]);const u=near[t][d];if(u>=0&&!solid[u]&&enemy(u)&&canTake(g,u,d))out.push(['A',u,-1,1,d])}
      else if(free(g,t)&&!enemy(t)&&walk(g,a))out.push(['A',t,-1,0,d])}}
    if(g.Z>=0){const s=g.Z;for(let d=0;d<8;d++)for(let t=s;;){t=near[t][d];if(t<0||solid[t])break;if(!(d&1)){t=near[t][d];if(t<0||solid[t])break}if(!walk(g,t)||hero(g,t))break;if(enemy(t)){if(canTake(g,t,d))out.push(['Z',t,-1,0,d]);break}out.push(['Z',t,-1,0,d])}
      // The door is easy to miss for him: a plain step onto it is allowed
      for(let d=0;d<8;d++){const t=near[s][d];if((t===door||t>=0&&water[t]===2)&&free(g,t)&&!enemy(t)&&!out.some(m=>m[0]==='Z'&&m[1]===t))out.push(['Z',t,-1,0,d])}
      if(g.flash===0&&beam(g,s).length)out.push(['Z',s,-1,3,0])}
    // the bridge is his light: he goes last
    return Q.last?out.filter(m=>!(m[0]==='Z'&&m[1]===door&&(g.W>=0||g.A>=0))):out}
  /** Enemies the Wizard sees: 8 straight ways, up to reach squares, trees and people block. */
  function beam(g,s){const o=[];for(let d=0;d<8;d++){let t=near[s][d];for(let i=0;i<(Q.beam??4)&&t>=0&&!solid[t];i++,t=near[t][d]){if(foe(g,t)>=0||gfoe(g,t)>=0||t===door&&g.bow){o.push(t);break}if(hero(g,t))break}}return o}
  function play(g,m){const [p,to,via,k,d]=m;g.t++;if(g.flash>0)g.flash--;
    if(k===3){for(const t of beam(g,g.Z)){if(t===door){g.bz=Q.stun??2;continue}const i=foe(g,t);if(i>=0){g.hs[i].dz=Q.stun??2;g.hs[i].a=-1}else g.gs[gfoe(g,t)].dz=Q.stun??2}g.flash=Q.charge??5}
    else if(k===1)take(g,to,d);
    else if(k===0){if(via>=0)take(g,via);take(g,to);g[p]=to;if(p==='W'){g.f=d;if(to===shield&&!g.sh){g.sh=1;for(const q of Q.wake??[]){const s=at(...q);if(foe(g,s)<0&&!hero(g,s)&&gfoe(g,s)<0)g.hs.push({s,d:0,a:-1,dz:Q.groggy??1})}}}if(to===door){g[p]=-2;g.bow=0}}
    if(g.act===2&&g.W===-2&&g.A===-2&&g.Z===-2&&(!Q.need||g.sh))g.over=1;
    return g}
  /** A hero goes down. In act 1 that's the moment the light comes. */
  function fall(g,p,by){
    if(g.act===2){g.over=-1;g.fell=p;return}
    g.act=2;g.fell=p;g.fellAt=g.t;g.lit=1;
    if(Q.big){g.hs=g.hs.filter(h=>!h.big);g.big=0}for(const h of g.hs){h.dz=Q.burst??3;h.a=-1}for(const o of g.gs)o.dz=Q.burst??3;
    // he gets back up where he fell. The Wizard steps out next to him, on the side of the bridge
    let best=-1,bv=1e9;for(let i=0;i<N;i++)if(walk(g,i)&&i!==door&&!water[i]&&!hero(g,i)&&foe(g,i)<0&&gfoe(g,i)<0&&i!==shield){const dd=Math.max(Math.abs((i/W|0)-(g[p]/W|0)),Math.abs(i%W-g[p]%W));const v=dd*10+toDoor[i];if(v<bv)bv=v,best=i}
    g.Z=best;g.wave=g.t;
    // the light: the nearest few stand there stunned, the rest run off into the trees and come back later
    const far=h=>Math.max(Math.abs((h.s/W|0)-(best/W|0)),Math.abs(h.s%W-best%W));g.hs.sort((a,b)=>far(a)-far(b));g.hs.length=Math.min(g.hs.length,Q.stay??3);g.left=Math.max(0,Math.max(Q.least??2,Q.total-g.took)-g.hs.length)}
  const scent=g=>['W','A','Z'].filter(p=>g[p]>=0);
  /** Where hound h will run next: to the square nearest its prey in one straight run. */
  function aim(g,h){let best=null;const P=scent(g);if(!P.length){h.a=-1;return}
    let prey=null,pv=1e9;for(const p of P){const R=runs(g,g[p],h.big);const v=R[h.s]*100+Math.abs((g[p]/W|0)-(h.s/W|0))+Math.abs(g[p]%W-h.s%W);if(v<pv)pv=v,prey=p}
    const R=runs(g,g[prey],h.big);const T=g[prey];
    for(let d=0;d<8;d+=h.big?1:2){let t=near[h.s][d];for(let k=1;k<=L&&hwalk(g,t)&&foe(g,t)<0&&gfoe(g,t)<0;k++,t=near[t][d]){const v=R[t]*1000+(Math.abs((T/W|0)-(t/W|0))+Math.abs(T%W-t%W))*10+k;if(!best||v<best[0])best=[v,d,t];if(hero(g,t))break}}
    if(!best||R[best[2]]>R[h.s]){h.a=-1;return}h.d=best[1];h.a=best[2];h.p=prey}
  /** The squares a hound's next run covers now. */
  function path(g,h){const o=[];if(h.a<0||h.dz)return o;let t=near[h.s][h.d];for(;hwalk(g,t);t=near[t][h.d]){if(foe(g,t)>=0||gfoe(g,t)>=0)break;o.push(t);const p=hero(g,t);if(p||t===h.a)break}return o}
  /** Who gets taken if nothing changes: the red heroes. */
  function danger(g){const o=[];{const q=bolt(g),t=q.at(-1),p=q.length&&hero(g,t);if(p&&!(p==='W'&&covers(g,4)))o.push(p)}if(Q.free){for(const h of g.hs)if(!h.dz)for(let d=0;d<8;d+=h.big?1:2){let t=near[h.s][d];for(let k=1;k<=L&&hwalk(g,t)&&foe(g,t)<0&&gfoe(g,t)<0;k++,t=near[t][d]){const p=hero(g,t);if(p){if(!(p==='W'&&!h.big&&covers(g,d)))o.push(p);break}}}}else for(const h of g.hs){const q=path(g,h);const p=q.length&&hero(g,q.at(-1));if(p&&!(p==='W'&&!h.big&&covers(g,h.d)))o.push(p)}for(let k=0;k<g.gs.length;k++){const x=g.gs[k];if(x.s<0||x.dz)continue;if(x.m)for(const d of [1,3,5,7]){const t=near[x.s][d],p=t>=0&&hero(g,t);if(p&&!(p==='W'&&covers(g,d)))o.push(p)}else for(const t of light(g,k)){const p=hero(g,t);if(p)o.push(p+'?')}}return o}
  function enemies(g,log){
    if(g.over)return g;const wasAct=g.act;if(Q.free)for(const h of g.hs)if(!h.dz)aim(g,h);
    if(g.bz)g.bz--;else{const q=bolt(g),t=q.at(-1),p=q.length&&hero(g,t);if(p){if(p==='W'&&covers(g,4))g.blocked=(g.blocked??0)+1;else{log?.push(['bolt',door,t,p]);fall(g,p,null);if(g.over)return g}}}
    if(g.act===wasAct)
    for(const h of [...g.hs]){if(!g.hs.includes(h))continue;if(h.dz){h.dz--;continue}if(h.a<0)continue;const q=path(g,h);let s=h.s;for(const t of q){const p=hero(g,t);if(p){if(p==='W'&&!h.big&&covers(g,h.d)){h.dz=Q.daze??2;h.a=-1;g.blocked=(g.blocked??0)+1;break}log?.push(['bite',h.s,t,p]);h.s=s;fall(g,p,h);if(g.over)return g;break}s=t}if(g.act!==wasAct)break;h.s=s}
    if(g.act===wasAct)for(let k=0;k<g.gs.length;k++){guard(g,k);if(g.over)return g;if(g.act!==wasAct)break}
    if(g.act===wasAct){ // arrivals
      const put=s=>{if(g.left>0&&hwalk(g,s)&&foe(g,s)<0&&!hero(g,s)&&gfoe(g,s)<0){g.hs.push({s,d:0,a:-1,dz:0});g.left--;return true}return false};
      if(g.act===1){const w=Q.waves.find(w=>w[0]===g.t);if(w)for(const q of w[1])put(at(...q));else{}
        const last=Q.waves.at(-1);if(g.t>last[0]&&(g.t-last[0])%(Q.again??2)===0){let n=0;for(let i=0;i<last[1].length&&n<(Q.more??3);i++){if(put(at(...last[1][(g.ga??0)%last[1].length])))n++;g.ga=(g.ga??0)+1}}}
      else{const n=Q.after(g.t-g.wave);for(let k=0;k<n;k++)for(let i=0;i<Q.gates.length;i++){g.ga=(g.ga??0)+1;if(put(at(...Q.gates[g.ga%Q.gates.length])))break}}
    }
    if(Q.big&&g.act===wasAct&&(g.act===1?g.t>=Q.big+6*(g.big??0)&&(g.big??0)<(Q.bigs??3):!g.big&&Q.back&&g.t-g.wave>=Q.back)){const a=g.act===1?Q.bigAt:Q.backAt??Q.bigAt;for(const q of a){const s=at(...q);if(foe(g,s)<0&&!hero(g,s)&&gfoe(g,s)<0){g.hs.push({s,d:0,a:-1,dz:0,big:1});g.big=(g.big??0)+1;break}}}
    for(const h of g.hs)if(!h.dz)aim(g,h);else h.a=-1;
    return g}
  function guard(g,k){const o=g.gs[k],w=gd[k];if(o.s<0)return;if(o.dz){o.dz--;return}
    const see=()=>{for(const t of light(g,k)){if(hero(g,t))return t}return -1};
    const turn=t=>{const r=(t/W|0)-(o.s/W|0),c=t%W-o.s%W;o.d=Math.abs(r)>=Math.abs(c)?r<0?0:4:c>0?2:6};
    const step=(to)=>{let b=-1,bv=1e9;const D=dist(to,t=>hwalk(g,t));for(let d=0;d<8;d+=2){const t=near[o.s][d];if(hwalk(g,t)&&!hero(g,t)&&foe(g,t)<0&&gfoe(g,t)<0&&t!==shield&&D[t]<bv&&D[t]<=D[o.s])bv=D[t],b=t}if(b>=0){turn(b);o.s=b}return b>=0};
    if(o.m){for(const d of [1,3,5,7]){const t=near[o.s][d],p=t>=0&&hero(g,t);if(p&&!(p==='W'&&covers(g,d))){fall(g,p,null);return}}
      const h=see();if(h>=0){o.last=h;o.m=1;step(h);turn(h)}else{if(o.m===1&&o.last!==o.s&&step(o.last)){const h2=see();if(h2>=0)o.last=h2;}else{o.m++;o.d=(o.d+2)%8;if(see()>=0){o.m=1;o.last=see()}if(o.m>3)o.m=0}}return}
    const h=see();if(h>=0){o.m=1;o.last=h;turn(h);return}
    const goal=at(...w.walk[o.k]);if(o.s===goal){o.k=(o.k+1)%w.walk.length;}const to=at(...w.walk[o.k]);if(to!==o.s)step(to);else if(w.look!==undefined)o.d=w.look;
    const h2=see();if(h2>=0){o.m=1;o.last=h2}}
  const key=g=>[g.W,g.A,g.Z,g.sh,g.sh?g.f:0,g.act,g.flash,g.left,g.bow,g.bz,Math.min(g.act===1?g.t:g.t-g.wave,60),g.ga,...g.hs.map(h=>h.s+'.'+h.a+'.'+(h.dz||0)+(h.big?'B':'')),...g.gs.map(o=>o.s+'.'+o.k+'.'+o.d+'.'+o.m+'.'+(o.dz||0))].join();
  return {Q,W,H,N,at,near,solid,water,door,shield,begin,clone,moves,play,enemies,danger,path,bolt,light,beam,toDoor,toShield,key,hero,foe,gfoe,covers,walk,
    show(g){let o='';for(let r=0;r<H;r++){for(let c=0;c<W;c++){const i=at(r,c),p=hero(g,i),f=foe(g,i);o+=p??(f>=0?(g.hs[f].big?'H':g.hs[f].dz?'z':'h'):gfoe(g,i)>=0?'g':i===shield&&!g.sh?'S':ch(i)==='W'||ch(i)==='A'||ch(i)==='S'||ch(i)==='s'?'.':ch(i))}o+='\n'}return o}}
}

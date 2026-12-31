import {Resvg} from '@resvg/resvg-js';import fs from 'fs';
const M=JSON.parse(fs.readFileSync('/root/work/road/moments2.json'));
const {map}=await import('/root/work/road/levels.mjs');
const W=412,C=9,R=11,CE=W/C,PX=3;const A=n=>'data:image/png;base64,'+fs.readFileSync('img/'+n+'.png').toString('base64');const I={};for(const n of ['war','arc','wiz','ske','bow','wolf','side','sideL'])I[n]=A(n);
let sd=5;const rnd=()=>{sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const f=x=>x.toFixed(1);
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const ch=(r,c)=>map[r]?.[c]??' ';
const defs=`<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1a24"/><stop offset=".5" stop-color="#0a1719"/><stop offset="1" stop-color="#070f10"/></linearGradient>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3a5c"/><stop offset=".5" stop-color="#14507a"/><stop offset="1" stop-color="#0c2f4c"/></linearGradient>
<linearGradient id="t1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fae8d"/><stop offset=".35" stop-color="#2f6b52"/><stop offset="1" stop-color="#0f2f27"/></linearGradient>
<linearGradient id="t2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5c9a93"/><stop offset=".35" stop-color="#275a55"/><stop offset="1" stop-color="#0c2829"/></linearGradient>
<linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3f3b"/><stop offset="1" stop-color="#0b1c1c"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98a55"/><stop offset="1" stop-color="#6a4826"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b7bfc4"/><stop offset="1" stop-color="#5a666c"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffeeb0"/><stop offset=".5" stop-color="#e0a83a"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef4f8"/><stop offset="1" stop-color="#7f929d"/></linearGradient>
<linearGradient id="prism" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9ab8"/><stop offset=".25" stop-color="#ffe39a"/><stop offset=".5" stop-color="#b6ffd0"/><stop offset=".75" stop-color="#9adcff"/><stop offset="1" stop-color="#d3aaff"/></linearGradient>
<radialGradient id="warm"><stop offset="0" stop-color="#ffd27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<radialGradient id="hero"><stop offset="0" stop-color="#7fd4ff" stop-opacity=".75"/><stop offset="1" stop-color="#58b7ff" stop-opacity="0"/></radialGradient>
<radialGradient id="redg"><stop offset="0" stop-color="#ff4d3d" stop-opacity=".65"/><stop offset="1" stop-color="#ff2a1a" stop-opacity="0"/></radialGradient>
<radialGradient id="burst"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".18" stop-color="#eafcff" stop-opacity=".7"/><stop offset=".5" stop-color="#a9d8ff" stop-opacity=".32"/><stop offset="1" stop-color="#8fb8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="moon"><stop offset="0" stop-color="#fffbe6" stop-opacity=".9"/><stop offset="1" stop-color="#cfe6ff" stop-opacity="0"/></radialGradient>
<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="2.2" stdDeviation="1.8" flood-color="#000" flood-opacity=".6"/></filter>
</defs>`;
const text=(x,y,s,size,o={})=>`<text x="${x}" y="${y}" font-family="${o.f??'Inter'}" font-weight="${o.w??400}" font-size="${size}" fill="${o.c??'#e8eef0'}" text-anchor="${o.a??'start'}" letter-spacing="${o.ls??0}">${esc(s)}</text>`;
function pine(x,y,s,k=0,op=1){const g=k%2?'t2':'t1';let h=`<g opacity="${op}"><ellipse cx="${f(x)}" cy="${f(y+s*.42)}" rx="${f(s*.4)}" ry="${f(s*.13)}" fill="#000" opacity=".45"/><rect x="${f(x-s*.055)}" y="${f(y+s*.2)}" width="${f(s*.11)}" height="${f(s*.24)}" fill="#4a3220"/>`;
 for(const [t,w,b] of [[-.28,.44,.32],[-.55,.35,.06],[-.82,.25,-.24]]){const n=5;let p=`M${f(x)} ${f(y+s*t)}`;const right=[];for(let i=1;i<=n;i++){const q=i/n;right.push([w*q,t+(b-t)*q-(i<n?0:0)])}
  p+=right.map(([a,b2],i)=>`L${f(x+s*a)} ${f(y+s*b2)}`+(i<n-1?`L${f(x+s*(a-.05))} ${f(y+s*(b2+.005))}`:'')).join('');for(let i=0;i<4;i++){const a=w-(2*w)*(i+.5)/4,a2=w-(2*w)*(i+1)/4;p+=`L${f(x+s*a)} ${f(y+s*(b-.07))}L${f(x+s*a2)} ${f(y+s*b)}`}
  p+=[...right].reverse().slice(1).map(([a,b2])=>`L${f(x-s*(a-.05))} ${f(y+s*(b2+.005))}L${f(x-s*a)} ${f(y+s*b2)}`).join('')+'z';h+=`<path d="${p}" fill="url(#${g})" stroke="#06181a" stroke-width="1.1" stroke-linejoin="round"/><path d="M${f(x)} ${f(y+s*t)}L${f(x-s*w)} ${f(y+s*b)}" stroke="#bfe6d6" stroke-width=".9" opacity=".55"/>`}
 return h+'</g>'}
const rock=(x,y,s)=>`<ellipse cx="${x}" cy="${y+s*.34}" rx="${s*.44}" ry="${s*.12}" fill="#000" opacity=".45"/><path d="M${x-s*.42} ${y+s*.34}L${x-s*.36} ${y-s*.05}L${x-s*.1} ${y-s*.3}L${x+s*.2} ${y-s*.24}L${x+s*.42} ${y+s*.08}L${x+s*.4} ${y+s*.34}z" fill="url(#stone)" stroke="#162024" stroke-width="1.2"/><path d="M${x-s*.1} ${y-s*.3}L${x-s*.02} ${y+s*.06}L${x+s*.42} ${y+s*.08}M${x-s*.02} ${y+s*.06}L${x-s*.12} ${y+s*.34}" stroke="#38454b" stroke-width="1" fill="none"/><path d="M${x-s*.36} ${y-s*.05}L${x-s*.1} ${y-s*.3}L${x+s*.2} ${y-s*.24}" stroke="#eef4f6" stroke-width="1.1" fill="none" opacity=".7"/>`;
const wagon=(x,y,s,shield)=>{const k=s;let h=`<g filter="url(#sh)"><rect x="${x-k*.42}" y="${y-k*.62}" width="${k*.84}" height="${k*1.05}" rx="4" fill="url(#wood)" stroke="#2a1a0c" stroke-width="1.4"/>`;for(let i=1;i<5;i++)h+=`<path d="M${x-k*.42} ${y-k*.62+k*1.05*i/5}h${k*.84}" stroke="#4a3118" stroke-width="1"/>`;h+=`<path d="M${x-k*.42} ${y-k*.6}h${k*.84}" stroke="#e8c48f" stroke-width="1.2"/>`;for(const [a,b] of [[-.5,-.38],[.5,-.38],[-.5,.22],[.5,.22]])h+=`<rect x="${x+k*a-3.4}" y="${y+k*b-k*.17}" width="6.8" height="${k*.36}" rx="3" fill="#3b2814" stroke="#1a1008" stroke-width="1"/>`;h+=`<path d="M${x-k*.16} ${y+k*.43}L${x-k*.1} ${y+k*.8}M${x+k*.16} ${y+k*.43}L${x+k*.1} ${y+k*.8}" stroke="#7a5530" stroke-width="3" stroke-linecap="round"/></g>`;return h};
const shieldPic=(x,y,s)=>`<circle cx="${x}" cy="${y}" r="${s*1.15}" fill="url(#warm)"/><g filter="url(#sh)"><path d="M${x} ${y-s*.62}C${x+s*.25} ${y-s*.5} ${x+s*.42} ${y-s*.48} ${x+s*.52} ${y-s*.48}C${x+s*.56} ${y+s*.1} ${x+s*.34} ${y+s*.46} ${x} ${y+s*.66}C${x-s*.34} ${y+s*.46} ${x-s*.56} ${y+s*.1} ${x-s*.52} ${y-s*.48}C${x-s*.42} ${y-s*.48} ${x-s*.25} ${y-s*.5} ${x} ${y-s*.62}z" fill="url(#steel)" stroke="url(#gold)" stroke-width="3"/><path d="M${x} ${y-s*.5}V${y+s*.54}M${x-s*.44} ${y-s*.08}H${x+s*.44}" stroke="url(#gold)" stroke-width="3"/><circle cx="${x}" cy="${y-s*.08}" r="${s*.13}" fill="url(#gold)" stroke="#5a3a08" stroke-width=".8"/></g>`;
/** The forest itself. o.lit: the bridge of light is there. */
function land(by,o={}){sd=11;const X=c=>c*CE,Y=r=>by+r*CE;let h='';
 // far bank and near ground
 h+=`<rect x="0" y="${Y(0)-40}" width="${W}" height="${CE+42}" fill="#14302c"/>`;
 for(let r=4;r<R;r++)for(let c=0;c<C;c++){const l=(r+c)%2===0;h+=`<rect x="${f(X(c))}" y="${f(Y(r))}" width="${f(CE+.4)}" height="${f(CE+.4)}" fill="${l?'#46705a':'#2b4f41'}"/>`;
  for(let i=0;i<9;i++){const x=X(c)+rnd()*CE,y=Y(r)+rnd()*CE;h+=`<path d="M${f(x)} ${f(y)}q${f(rnd()*2-1)} -3 ${f(rnd()*3-1.5)} -${f(3+rnd()*3)}" stroke="${rnd()<.5?'#8fc2a0':'#17352b'}" stroke-width=".8" fill="none" opacity="${f(.25+rnd()*.3)}"/>`}}
 // the road
 const road=[[10.5,4.9],[9.5,4.6],[8.4,4.4],[7.2,3.7],[6.1,2.9],[5.2,2.55],[4,2.5]].map(([r,c])=>[X(c),Y(r)]);const pd=(()=>{let d=`M${road[0].map(f).join(' ')}`;for(let i=0;i<road.length-1;i++){const p=road[Math.max(0,i-1)],a=road[i],b=road[i+1],n=road[Math.min(road.length-1,i+2)];d+=`C${f(a[0]+(b[0]-p[0])/6)} ${f(a[1]+(b[1]-p[1])/6)} ${f(b[0]-(n[0]-a[0])/6)} ${f(b[1]-(n[1]-a[1])/6)} ${f(b[0])} ${f(b[1])}`}return d})();
 h+=`<path d="${pd}" stroke="#c9ad7e" stroke-width="${CE*.62}" stroke-linecap="round" fill="none" opacity=".26"/><path d="${pd}" stroke="#e8d3a6" stroke-width="${CE*.4}" stroke-linecap="round" fill="none" opacity=".16"/>`;
 for(const k of [-.13,.13])h+=`<path d="${pd}" transform="translate(${CE*k} 0)" stroke="#3a2c18" stroke-width="2" stroke-dasharray="9 4" fill="none" opacity=".3"/>`;
 // river
 h+=`<rect x="0" y="${Y(1)}" width="${W}" height="${CE*3}" fill="url(#water)"/>`;
 h+=`<ellipse cx="${X(6.6)}" cy="${Y(2.4)}" rx="${CE*1.5}" ry="${CE*1.1}" fill="url(#moon)" opacity=".55"/><circle cx="${X(6.6)}" cy="${Y(2.3)}" r="${CE*.42}" fill="#fffbe9" opacity=".92"/>`;
 for(let i=0;i<34;i++){const x=rnd()*W,y=Y(1)+8+rnd()*(CE*3-16),w=10+rnd()*20;h+=`<path d="M${f(x)} ${f(y)}q${f(w/4)} -4 ${f(w/2)} 0t${f(w/2)} 0" stroke="#a9d4f0" stroke-width="1.3" fill="none" opacity="${f(.2+rnd()*.35)}"/>`}
 const edge=(y,s)=>{let p=`M0 ${f(y)}`;for(let i=1;i<=18;i++)p+=`L${f(W*i/18)} ${f(y+(rnd()*5-2.5))}`;return `<path d="${p}" stroke="#0a1f1c" stroke-width="6" fill="none"/><path d="${p}" transform="translate(0 ${s})" stroke="#bfe0ea" stroke-width="1.2" fill="none" opacity=".5"/>`};h+=edge(Y(1),4.5)+edge(Y(4),-4.5);
 // bridge
 const bx=X(2),w=CE;
 if(o.lit){h+=`<rect x="${bx-CE*.5}" y="${Y(1)-6}" width="${w+CE}" height="${CE*3+12}" fill="#cfeaff" opacity=".1"/><rect x="${bx-CE*.18}" y="${Y(1)-4}" width="${w+CE*.36}" height="${CE*3+8}" rx="6" fill="#e6f6ff" opacity=".2"/><rect x="${bx+1}" y="${Y(1)-4}" width="${w-2}" height="${CE*3+8}" fill="url(#prism)" opacity=".86"/>`;for(let i=0;i<=12;i++)h+=`<path d="M${bx+1} ${f(Y(1)-4+i*(CE*3+8)/12)}h${w-2}" stroke="#fff" stroke-width="${i%4===0?2:.9}" opacity="${i%4===0?.95:.6}"/>`;h+=`<path d="M${bx+1} ${Y(1)-4}v${CE*3+8}M${bx+w-1} ${Y(1)-4}v${CE*3+8}" stroke="#fff" stroke-width="2.4"/>`}
 else{for(const [y0,n,dir] of [[Y(1)-3,3,1],[Y(4)+3,4,-1]])for(let i=0;i<n;i++){const y=y0+dir*i*8.6,cut=i===n-1?.5+rnd()*.2:1;h+=`<rect x="${bx+2+(i===n-1?w*.2:0)}" y="${f(dir>0?y:y-7.6)}" width="${f((w-4)*cut)}" height="7.6" rx="1" fill="url(#wood)" stroke="#2a1a0c" stroke-width="1"/>`}
  h+=`<g transform="rotate(24 ${bx+w*.9} ${Y(2.6)})"><rect x="${bx+w*.6}" y="${Y(2.6)}" width="${w*.62}" height="7" rx="1" fill="url(#wood)" stroke="#2a1a0c" stroke-width="1" opacity=".85"/></g>`}
 for(const [r,s] of [[1,-1],[4,1]])for(const x of [bx-3,bx+w-5])h+=`<g filter="url(#sh)"><rect x="${x}" y="${Y(r)-(s<0?14:4)}" width="8" height="19" rx="2" fill="url(#stone)" stroke="#1c262a" stroke-width="1"/></g>`;
 return h}
function pieces(st,by,o={}){const X=c=>c*CE,Y=r=>by+r*CE,mid=s=>[X(s%C)+CE/2,Y(s/C|0)+CE/2];let h='';const sq=(s,c,op)=>`<rect x="${f(X(s%C))}" y="${f(Y(s/C|0))}" width="${f(CE)}" height="${f(CE)}" fill="${c}" opacity="${op}"/>`;
 // red runs
 if(!o.noruns){st.hs.forEach((q,i)=>{const p=st.paths[i];if(!p?.length||q.dz)return;for(const t of p)h+=sq(t,'#d5281f',.36)});
 if(st.bow&&o.bolt!==false)for(const t of st.bolt)h+=sq(t,'#d5281f',.3)}
 const flat=[],top=[];
 if(!o.noruns)st.hs.forEach((q,i)=>{const p=st.paths[i];if(!p?.length||q.dz)return;const [x1,y1]=mid(q.s),[x2,y2]=mid(p.at(-1)),L=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/L,uy=(y2-y1)/L,a=Math.atan2(uy,ux)*180/Math.PI,hh=[st.W,st.A,st.Z].includes(p.at(-1))?.46:.18,h0=q.big?.95:.4,ex=x2-ux*CE*hh,ey=y2-uy*CE*hh;(hh>.4?top:flat).push(`<path d="M${f(x1+ux*CE*h0)} ${f(y1+uy*CE*h0)}L${f(ex-ux*9)} ${f(ey-uy*9)}" stroke="#1a0504" stroke-width="7" stroke-linecap="round" opacity=".55"/><path d="M${f(x1+ux*CE*h0)} ${f(y1+uy*CE*h0)}L${f(ex-ux*9)} ${f(ey-uy*9)}" stroke="#ff5a45" stroke-width="4" stroke-linecap="round"/><path transform="translate(${f(ex)} ${f(ey)}) rotate(${f(a)})" d="M2 0L-12 -8L-9 0L-12 8z" fill="#ff5a45" stroke="#1a0504" stroke-width="1.2"/>`)});
 // things by row
 const L=[];const add=(r,h)=>L.push([r,h]);
 for(let r=4;r<R;r++)for(let c=0;c<C;c++){if(ch(r,c)!=='#')continue;const x=X(c)+CE/2,y=Y(r)+CE/2,k=r*7+c*3;add(r-.1,(r===5&&c===3||r===9&&c===6)?rock(x,y,CE*.95):pine(x,y+CE*.08,CE*1.12,k))}
 add(6.6,wagon(X(0)+CE/2,Y(6)+CE*.55,CE));if(!st.sh)add(7.05,shieldPic(X(1)+CE/2,Y(6)+CE/2,CE*.52));
 for(let c=0;c<C;c++)if(c!==2)add(-.2,pine(X(c)+CE*(.5+(c%3-1)*.08),Y(0)+CE*.3,CE*(1.05+(c%2)*.2),c));
 const im=(n,s,k=1.02,dy=0,x)=>{const [mx,my]=mid(s),z=CE*k;return `<g filter="url(#sh)"><image href="${I[n]}" x="${f(mx-z/2)}" y="${f(my-z/2+dy)}" width="${f(z)}" height="${f(z)}"/></g>`+(x??'')};
 const glow=(s,id,k)=>{const [x,y]=mid(s);return `<circle cx="${f(x)}" cy="${f(y)}" r="${CE*k}" fill="url(#${id})"/>`};
 for(const [p,n] of [['W','war'],['A','arc'],['Z','wiz']])if(st[p]>=0)add((st[p]/C|0)+.1,glow(st[p],'hero',.85)+(o.down===p?`<g transform="rotate(78 ${mid(st[p]).map(f).join(' ')})" opacity=".95">${im(n,st[p],.95)}</g>`:im(n,st[p],1.0,-2)));
 if(st.sh&&st.W>=0&&o.down!=='W'){const [x,y]=mid(st.W);add((st.W/C|0)+.2,`<g transform="translate(${f(x)} ${f(y)}) rotate(${st.f*45})"><path d="M-${f(CE*.47)} -${f(CE*.3)}A${f(CE*.56)} ${f(CE*.56)} 0 0 1 ${f(CE*.47)} -${f(CE*.3)}" stroke="#4a2d05" stroke-width="7.5" fill="none" stroke-linecap="round"/><path d="M-${f(CE*.47)} -${f(CE*.3)}A${f(CE*.56)} ${f(CE*.56)} 0 0 1 ${f(CE*.47)} -${f(CE*.3)}" stroke="#ffcf5a" stroke-width="4.6" fill="none" stroke-linecap="round"/></g>`)}
 st.hs.forEach((q,i)=>{const p=st.paths[i],n=q.big?'wolf':q.d===2&&p?.length?'side':q.d===6&&p?.length?'sideL':'wolf';const [x,y]=mid(q.s);const big=x=>x>W-CE*.8?-(x+CE*.8-W):x<CE*.8?CE*.8-x:0;add((q.s/C|0)+(q.big?1.2:.15),(q.dz?'':glow(q.s,'redg',q.big?1.15:.62))+(q.big?`<g transform="translate(${f(big(x))} 0)">`:'')+im(n,q.s,q.big?1.62:.98,q.big?-CE*.2:-1)+(q.big?`<ellipse cx="${f(x-CE*.155)}" cy="${f(y-CE*.255)}" rx="3" ry="2.2" fill="#ff3b2a"/><ellipse cx="${f(x+CE*.155)}" cy="${f(y-CE*.255)}" rx="3" ry="2.2" fill="#ff3b2a"/></g>`:'')+(q.dz?`<g opacity=".95">${[[-.3,-.44],[0,-.58],[.3,-.44]].map(([a,b])=>`<path transform="translate(${f(x+CE*a)} ${f(y+CE*b)})" d="M0 -5L1.4 -1.4L5 0L1.4 1.4L0 5L-1.4 1.4L-5 0L-1.4 -1.4z" fill="#fff6c8" stroke="#5a4510" stroke-width=".7"/>`).join('')}</g>`:''))});
 for(const q of st.gs)if(q.s>=0)add((q.s/C|0)+.12,im('ske',q.s,.96));
 if(st.bow)add(.1,im('bow',2,1.05,-2));
 L.sort((a,b)=>a[0]-b[0]);return h+flat.join('')+L.map(l=>l[1]).join('')+top.join('')}
const badge=(x,y,n)=>`<circle cx="${f(x)}" cy="${f(y)}" r="11.5" fill="#ffe08a" stroke="#1b1407" stroke-width="1.6"/>${text(x,y+4.7,String(n),13,{a:'middle',w:600,c:'#1b1407'})}`;
function page(name,H,body){const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W*PX}" height="${H*PX}">${defs}<rect width="${W}" height="${H}" fill="url(#sky)"/>${body}</svg>`;
 fs.writeFileSync('out/'+name+'.png',new Resvg(svg,{font:{fontFiles:['cinzel-latin-700-normal','inter-latin-400-normal','inter-latin-600-normal'].map(n=>'fonts/'+n+'.ttf'),loadSystemFonts:false,defaultFontFamily:'Inter'}}).render().asPng())}
const title=(s,sub)=>text(W/2,42,s,25,{f:'Cinzel',w:700,a:'middle',c:'#f2ecd8',ls:.5})+(sub?text(W/2,65,sub,14.5,{a:'middle',c:'#b9cbc8'}):'');
const BY=92,BH=CE*R,shade=`<rect x="0" y="${BY-40}" width="${W}" height="26" fill="#0c1a24"/>`;
const lines=(y,L)=>L.map((l,i)=>text(24,y+i*24,l,15.5,{c:'#dbe5e4'})).join('');
const start={W:10*C+5,A:10*C+4,Z:-3,sh:0,f:0,hs:[],paths:[],gs:[{s:5*C+2}],bow:1,bolt:[],act:1};
const only=process.argv[2];const P={
 '1-map':()=>{const at=(r,c)=>[c*CE+CE/2,BY+r*CE+CE/2];const items=[['The start','The Warrior and the Archer, just out of the castle.'],['Your shield','On a wagon off the path. A guard walks past it.'],['The broken bridge','Nobody gets across until the Wizard comes.'],['The Crossbowman','He shoots along the bridge. The shield stops him.'],['Red arrows','Where the hounds come in.']];
  page('1-map',BY+BH+40+items.length*58,title('The Road','Level two of Dark Prism')+land(BY)+pieces(start,BY)+[[8,0,0],[10,0,0],[6,8,180],[8,8,180],[10,3,270],[10,7,270]].map(([r,c,a])=>`<g transform="translate(${f(at(r,c)[0])} ${f(at(r,c)[1])}) rotate(${a})"><path d="M-19 0H4" stroke="#1a0504" stroke-width="7" stroke-linecap="round" opacity=".5"/><path d="M-19 0H4" stroke="#ff5a45" stroke-width="4" stroke-linecap="round"/><path d="M15 0L1 -8L4 0L1 8z" fill="#ff5a45" stroke="#1a0504" stroke-width="1.2"/></g>`).join('')+[[10,6,-.05,.05],[7,0,.0,.38],[3,3,.05,0],[0,3,-.05,.12]].map(([r,c,a,b],i)=>badge(at(r,c)[0]+CE*a,at(r,c)[1]+CE*b,i+1)).join('')+items.map(([a,b],i)=>{const y=BY+BH+34+i*58;return (i<4?badge(34,y+6,i+1):`<path d="M22 ${y+6}H40" stroke="#ff5a45" stroke-width="4" stroke-linecap="round"/><path d="M50 ${y+6}l-14 -8l3 8l-3 8z" fill="#ff5a45"/>`)+text(60,y+4,a,16.5,{f:'Cinzel',w:700,c:'#f2ecd8'})+text(60,y+25,b,14.2,{c:'#c5d2d0'})}).join(''))},
 '2-hunted':()=>page('2-hunted',BY+BH+96,title('Hunted')+land(BY)+pieces(M.a,BY,{bolt:false})+lines(BY+BH+34,['Red shows where each hound runs next.','You get one move, and both heroes are in the way.'])),
 '3-light':()=>{const s=M.b,z=s.Z,x=(z%C)*CE+CE/2,y=BY+(z/C|0)*CE+CE/2;let rays='';for(let i=0;i<20;i++){const a=i*Math.PI/10+.12,l=CE*(2.6+(i%3)*.8);rays+=`<path d="M${f(x)} ${f(y)}L${f(x+Math.cos(a-.045)*l)} ${f(y+Math.sin(a-.045)*l)}L${f(x+Math.cos(a+.045)*l)} ${f(y+Math.sin(a+.045)*l)}z" fill="${['#ffd9e6','#fff3c4','#d6ffe6','#d2efff','#ead9ff'][i%5]}" opacity=".34"/>`}
  page('3-light',BY+BH+96,title('The Wizard’s light')+land(BY,{lit:1})+`<circle cx="${f(x)}" cy="${f(y)}" r="${CE*4.4}" fill="url(#burst)"/>`+rays+pieces({...s,gs:s.gs},BY,{bolt:false})+lines(BY+BH+34,['One of you goes down, and the Wizard steps in.','The hounds freeze. His light mends the bridge.']))},
 '4-bridge':()=>page('4-bridge',BY+BH+96,title('Across the bridge')+land(BY,{lit:1})+pieces(M.c,BY)+lines(BY+BH+34,['The shield stops the bolts for everyone behind it.','The Wizard holds the bridge, so he crosses last.']))};
for(const k of Object.keys(P))if(!only||k.startsWith(only))P[k]();

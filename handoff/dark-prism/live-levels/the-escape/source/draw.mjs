import {Resvg} from '@resvg/resvg-js'; import fs from 'fs';
const b64=f=>'data:image/png;base64,'+fs.readFileSync('img/'+f+'.png').toString('base64');
const imgs={}; const I=n=>imgs[n]??=b64(n);
const W=412,H=770,CE=W/11,S=JSON.parse(fs.readFileSync('theft/states.json')),Q=JSON.parse(fs.readFileSync('theft/f.json')),M=Q.map;
const PIC=['','war','arc','wiz','ske','nec','ass','lich'];
const on=(r,c)=>(M[r]?.[c]??' ')!==' ';
const C={ink:'#e9ecee',soft:'#a9b3ba',gold:'#eebb55',move:'#00c0f5',take:'#ff3b3f',shoot:'#ff38ba'};
const pic=(n,x,y,s,x2='')=>`<image href="${I(n)}" x="${x}" y="${y}" width="${s}" height="${s}" ${x2}/>`;
const T=(t,x,y,s,o={})=>`<text x="${x}" y="${y}" font-family="${o.f??'Inter'}" font-weight="${o.w??600}" font-size="${s}" fill="${o.c??C.ink}" text-anchor="${o.a??'start'}" ${o.x??''}>${t}</text>`;
const defs=`<defs>
<linearGradient id="rock" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#2b3337"/><stop offset=".75" stop-color="#171d20"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#a3a8a6"/><stop offset=".6" stop-color="#6d7473"/><stop offset="1" stop-color="#525a5a"/></linearGradient>
<linearGradient id="pil" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#a7adab"/><stop offset="1" stop-color="#596161"/></linearGradient>
<radialGradient id="ball" cx=".38" cy=".3" r=".75"><stop offset="0" stop-color="#e6e9e5"/><stop offset=".5" stop-color="#a5abaa"/><stop offset="1" stop-color="#6a7171"/></radialGradient>
<radialGradient id="door" cx=".5" cy="1" r=".95"><stop offset="0" stop-color="#ffe6a8"/><stop offset=".55" stop-color="#d9923a"/><stop offset="1" stop-color="#6b3f18"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#60cdff" stop-opacity=".95"/><stop offset=".45" stop-color="#60cdff" stop-opacity=".5"/><stop offset="1" stop-color="#60cdff" stop-opacity="0"/></radialGradient>
<radialGradient id="warm"><stop offset="0" stop-color="#eea64a" stop-opacity=".6"/><stop offset="1" stop-color="#eea64a" stop-opacity="0"/></radialGradient>
<radialGradient id="goldglow"><stop offset="0" stop-color="#ffcf66" stop-opacity=".75"/><stop offset="1" stop-color="#ffcf66" stop-opacity="0"/></radialGradient>
<radialGradient id="flame" cx=".5" cy=".8" r=".8"><stop offset="0" stop-color="#fff4c4"/><stop offset=".5" stop-color="#ffb545"/><stop offset="1" stop-color="#e0641c"/></radialGradient>
<linearGradient id="iron" x1="0" x2="1"><stop offset="0" stop-color="#4c575c"/><stop offset=".45" stop-color="#cfd8dc"/><stop offset="1" stop-color="#3a4347"/></linearGradient>
<radialGradient id="title" cx=".5" cy=".34" r=".7" gradientTransform="translate(0 .1) scale(1 .66)"><stop offset="0" stop-color="#5b3a14" stop-opacity=".67"/><stop offset="1" stop-color="#5b3a14" stop-opacity="0"/></radialGradient>
<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.2" flood-color="#000" flood-opacity=".7"/></filter>
<filter id="sh2" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity="1"/></filter>
<filter id="gl" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="0" dy="0" stdDeviation="13" flood-color="#57d58a" flood-opacity=".5"/></filter>
<filter id="tg" x="-20%" y="-60%" width="140%" height="220%"><feDropShadow dx="0" dy="1" stdDeviation="9" flood-color="#eea64a" flood-opacity=".65"/></filter>
${['bronze','#f7c08e','#c0713a','#6d3513'],''}</defs>`.replace(/bronze,.*?(?=<\/defs>)/s,'');
const metals={bronze:['#ffd2a6','#c4763d','#6b3514'],silver:['#ffffff','#b4bdc4','#5d676e'],gold:['#fff0b8','#eebb55','#8a5a12']};
const metalDefs=Object.entries(metals).map(([k,[a,b,c]])=>`<linearGradient id="k-${k}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('');
/** A key, drawn in a 100 box. */
const key=(m,x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s/100})"><g transform="rotate(-38 50 50)" fill="url(#k-${m})" stroke="#0d0f10" stroke-width="5" stroke-linejoin="round" paint-order="stroke"><path fill-rule="evenodd" d="M50 2a20 20 0 1 1 0 40a20 20 0 1 1 0-40zM50 12a10 10 0 1 0 0 20a10 10 0 1 0 0-20z"/><path d="M42 40h16v6h-3v32h16v7h-6v6h-6v-6h-4v11h-10v-50h-3z"/></g></g>`;
const rockAt=(r,c)=>[-1,0,1].some(a=>[-1,0,1].some(b=>on(r+a,c+b)));
function floor(st,by){let h='';const X=c=>c*CE,Y=r=>by+r*CE,k=(r,c)=>(20+(r*7+c*13)%5*15)/100;
 for(let r=0;r<11;r++)for(let c=0;c<11;c++){const ch=M[r][c],x=X(c),y=Y(r),e=CE+.3;
  if(ch===' '){if(!rockAt(r,c))continue;h+=`<rect x="${x+.3}" y="${y+.3}" width="${CE-.6}" height="${CE-.6}" rx="2" fill="url(#rock)" stroke="#0a0e10" stroke-width=".6"/><path d="M${x+1} ${y+1}h${CE-2}" stroke="#fff" stroke-opacity=".12"/><path d="M${x} ${y+CE/2}h${CE}M${x+CE*k(r,c)} ${y}v${CE/2}M${x+CE*(1-k(r,c))} ${y+CE/2}v${CE/2}" stroke="#0b1012" stroke-width="1.5" opacity=".8"/>`;continue}
  const isWall=ch==='#'&&(r<=3||r===8);
  if(ch==='#'&&isWall){h+=`<rect x="${x}" y="${y}" width="${e}" height="${e}" fill="url(#wall)"/><path d="M${x} ${y+1}h${CE}" stroke="#dfe3e0" stroke-width="2"/><path d="M${x} ${y+CE-2}h${CE}" stroke="#333a3b" stroke-width="4"/><path d="M${x} ${y+CE*.48}h${CE}M${x+CE*k(r,c)} ${y+2}v${CE*.46}M${x+CE*(1-k(r,c))} ${y+CE*.48}v${CE*.44}" stroke="#3b4344" stroke-width="1.5"/>`;continue}
  if(ch==='D'){h+=`<circle cx="${x+CE/2}" cy="${y+CE/2}" r="${CE*1.15}" fill="url(#warm)"/><path id="d" d="M${x+1} ${y+CE}V${y+CE*.45}a${CE/2-1} ${CE*.43} 0 0 1 ${CE-2} 0V${y+CE}z" fill="url(#door)" stroke="#f3cf83" stroke-width="2"/>`+[.62,.78,.94].map((q,i)=>`<path d="M${x+CE*(.2-.05*i)} ${y+CE*q}h${CE*(.6+.1*i)}" stroke="#ffefc9" stroke-width="1.5" opacity=".7"/>`).join('');continue}
  h+=pic((r+c)%2?'light':'dark',x,y,e);
  if(ch==='#'){const q=CE*.07;h+=`<g filter="url(#sh)"><rect x="${x+q}" y="${y+q}" width="${CE-2*q}" height="${CE-2*q}" rx="${CE*.2}" fill="url(#pil)"/></g><path d="M${x+q+5} ${y+q+1}h${CE-2*q-10}" stroke="#e2e6e3" stroke-width="1.4"/><circle cx="${x+CE/2}" cy="${y+CE/2}" r="${CE*.31}" fill="url(#ball)" stroke="#3d4546" stroke-width="1.5"/>`}
 }
 for(const c of [4,6]){const x=X(c)+CE*.36,y=Y(0)+CE*.2;h+=`<circle cx="${x+CE*.14}" cy="${y+CE*.24}" r="${CE*.62}" fill="url(#warm)"/><ellipse cx="${x+CE*.14}" cy="${y+CE*.24}" rx="${CE*.13}" ry="${CE*.23}" fill="url(#flame)"/>`}
 return h}
const bars=(x,y,s,n=4)=>{let h='<g filter="url(#sh)">';for(let i=0;i<n;i++)h+=`<rect x="${x+s*(.08+i*.84/(n-1))-s*.045}" y="${y}" width="${s*.09}" height="${s}" rx="1" fill="url(#iron)" stroke="#12181a" stroke-width=".7"/>`;h+=`<rect x="${x}" y="${y+s*.16}" width="${s}" height="${s*.09}" fill="url(#iron)" stroke="#12181a" stroke-width=".7"/><rect x="${x}" y="${y+s*.76}" width="${s}" height="${s*.09}" fill="url(#iron)" stroke="#12181a" stroke-width=".7"/></g>`;return h};
const lock=(x,y,s)=>`<g filter="url(#sh)"><rect x="${x+s*.31}" y="${y+s*.32}" width="${s*.38}" height="${s*.36}" rx="2.5" fill="url(#k-gold)" stroke="#2a1a04" stroke-width="1"/><circle cx="${x+s/2}" cy="${y+s*.46}" r="${s*.055}" fill="#2a1a04"/><rect x="${x+s*.475}" y="${y+s*.47}" width="${s*.05}" height="${s*.13}" fill="#2a1a04"/></g>`;
/** An open door: the bars swung against the wall. */
const openDoor=(x,y,s,left)=>{const X=left?x-s*.02:x+s*.86;return `<g filter="url(#sh)"><rect x="${X}" y="${y-s*.1}" width="${s*.16}" height="${s*1.02}" rx="2" fill="url(#iron)" stroke="#12181a" stroke-width=".8"/>${[.12,.36,.6,.84].map(q=>`<rect x="${X-s*.02}" y="${y+s*(q-.1)}" width="${s*.2}" height="${s*.07}" fill="#97a3a8" stroke="#12181a" stroke-width=".5"/>`).join('')}</g>`};
function board(st,by,o={}){const X=c=>c*CE,Y=r=>by+r*CE,mid=(r,c)=>[X(c)+CE/2,Y(r)+CE/2];let h=floor(st,by);
 h+=openDoor(X(5),Y(8),CE,false);
 // the empty cell across, its door open
 h+=openDoor(X(8),Y(3),CE,false);
 if(o.risk)for(const [r,c] of st.risk)h+=`<rect x="${X(c)}" y="${Y(r)}" width="${CE}" height="${CE}" fill="#b3202c" opacity=".55"/>`;
 for(const [r,c] of o.was??[])h+=`<rect x="${X(c)}" y="${Y(r)}" width="${CE}" height="${CE}" fill="#ffe9a6" opacity=".24"/>`;
 for(const [r,c] of o.hit??[])h+=`<rect x="${X(c)}" y="${Y(r)}" width="${CE}" height="${CE}" fill="#c4242c" opacity=".5"/>`;
 if(o.walk){const p=Q.walk.map(([r,c])=>mid(r,c).join(',')).join(' ');h+=`<polygon points="${p}" fill="none" stroke="#ffb08a" stroke-width="2.6" stroke-dasharray="5 5" stroke-linejoin="round" opacity=".95"/>`;
  for(const [r,c,a] of [[5,5,0],[6,6,90],[7,5,180],[6,4,270]].filter(([r,c])=>!st.p.some(p=>p[0]===r&&p[1]===c))){const [x,y]=mid(r,c);h+=`<path transform="translate(${x} ${y}) rotate(${a})" d="M-5 -6L6 0L-5 6z" fill="#ffb08a" stroke="#1a1210" stroke-width="1"/>`}}
 if(st.sel&&!o.nosel){const [r,c]=st.sel;h+=`<rect x="${X(c)+1}" y="${Y(r)+1}" width="${CE-2}" height="${CE-2}" fill="#ffe9a6" fill-opacity=".36" stroke="#fff" stroke-width="2"/>`}
 // the Archer locked up
 const man=(r,c,p,x2='')=>pic(PIC[p],X(c)+CE*.03,Y(r)+CE*.03,CE*.94,`filter="url(#sh)" ${x2}`);
 if(!st.freed){h+=`<g opacity=".8">${man(2,2,2)}</g>`;h+=bars(X(2),Y(3),CE)+lock(X(2),Y(3),CE)}
 else h+=openDoor(X(2),Y(3),CE,true);
 for(const [r,c,p] of st.p)if(p<=3)h+=`<circle cx="${mid(r,c)[0]}" cy="${mid(r,c)[1]}" r="${CE*.8}" fill="url(#glow)"/>`;
 for(const [r,c,p] of st.p)h+=man(r,c,p);
 if(!o.nosel)for(const [r,c,k] of st.mk){const [x,y]=mid(r,c);
  if(k==='m')h+=`<circle cx="${x}" cy="${y}" r="${CE*.18}" fill="${C.move}" stroke="#0a1114" stroke-opacity=".67" stroke-width="1.5"/>`;
  else{const col={c:C.take,s:C.shoot,g:C.gold}[k];if(k==='g')h+=`<circle cx="${x}" cy="${y}" r="${CE*.95}" fill="url(#goldglow)"/>`;h+=`<circle cx="${x}" cy="${y}" r="${CE*.46}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="5"/><circle cx="${x}" cy="${y}" r="${CE*.46}" fill="none" stroke="${col}" stroke-width="3"/>`;if(k==='s')h+=`<circle cx="${x}" cy="${y}" r="${CE*.12}" fill="${col}"/>`}}
 return h}
const btn=(x,y,w,hh,label,ico,act,badge)=>`<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="8" fill="${act?'#7c1a1f':'#141b1e'}" stroke="${act?'#e0595c':'#fff'}" stroke-opacity="${act?1:.16}"/><g transform="translate(${x+w/2-13} ${y+10}) scale(1.083)" fill="none" stroke="${C.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ico}</g>${T(label,x+w/2,y+53,13,{a:'middle',c:act?'#fff':C.soft})}${badge?`<rect x="${x+w-18}" y="${y-8}" width="21" height="21" rx="10.5" fill="#ffe39a"/>${T(badge,x+w-7.5,y+7.5,13,{a:'middle',c:'#17120a'})}`:''}`;
const EYE='<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',BACK='<path d="M9 6 4.5 10.5 9 15M5 10.5h9a5 5 0 0 1 0 10h-3"/>';
const head=(lv)=>`<rect width="${W}" height="${H}" fill="#0c1113"/><image href="${I('bg')}" x="-14" y="0" width="440" height="${H}" preserveAspectRatio="xMidYMid slice"/>${T('The Escape',14,33,21,{f:'Cinzel',w:700})}${T(lv,W-104,31,14,{c:C.soft,a:'end'})}<g fill="none" stroke="${C.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(${W-82} 13)" d="M5 12a7.5 7.5 0 1 0 2.4-5.5M7.8 2.6v4.3h4.3"/><path transform="translate(${W-38} 13)" d="M4 7h16M4 12h16M4 17h16"/></g>`;
const info=(p,name,short)=>`<rect x="8" y="${H-94}" width="${W-16}" height="86" rx="8" fill="#141b1e" fill-opacity=".85" stroke="#fff" stroke-opacity=".14"/>${pic(p,20,H-77,52)}${T(name,84,H-61+4,17,{f:'Cinzel',w:700})}${short.map((l,i)=>T(l,84,H-36+i*19.5,14.5,{w:400,c:C.soft})).join('')}<g transform="translate(${W-44} ${H-62})" fill="none" stroke="${C.soft}" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></g>`;
const BY=160;
function play(st,o){const foes=st.p.filter(p=>p[2]>3).length;
 let h=head(o.lv??'Easy')+T(o.say,W/2,98,16,{a:'middle'})+(o.say2?T(o.say2,W/2,119,16,{a:'middle'}):'')+board(st,BY,o);
 h+=T(st.turn,W*.13,BY+13,24,{f:'Cinzel',w:700,a:'middle'})+T('turn',W*.13,BY+29,13,{a:'middle',c:C.soft})+T(foes,W*.87,BY+13,24,{f:'Cinzel',w:700,a:'middle'})+T('enemies',W*.87,BY+29,13,{a:'middle',c:C.soft});
 h+=btn(6,BY+W-66,95,62,'Danger',EYE,o.risk)+btn(W-101,BY+W-66,95,62,'Take back',BACK,false);
 return h+info(...o.info)}
const dark=`<rect width="${W}" height="${H}" fill="#07090b"/><rect width="${W}" height="${H}" fill="url(#title)"/>`;
const gold='#f6e3b4';
const big=(t,y,s,o={})=>`<g filter="url(#tg)">${T(t,W/2,y,s,{f:'Cinzel',w:700,a:'middle',c:gold,...o})}</g>`;
const cta=(t,y,main,x=16,w=W-32)=>`<rect x="${x}" y="${y}" width="${w}" height="50" rx="6" fill="${main?C.gold:'#0000'}" stroke="${main?C.gold:'#ffffff'}" stroke-opacity="${main?1:.3}"/>${T(t,x+w/2,y+31,16,{a:'middle',c:main?'#1b1407':C.ink})}`;
/** The Lich King over the castle, the Warrior and the Archer behind bars. */
function cast(cx,y,w){const x=cx-w/2,c=w*.40;let h=`<g filter="url(#gl)">${pic('big-lich',cx-w*.31,y,w*.62)}</g>`;
 const cell=(X,n)=>{const Y=y+w*.60;return `<rect x="${X}" y="${Y}" width="${c}" height="${c}" rx="4" fill="#0b0f11" stroke="#59646a" stroke-width="2.5"/><circle cx="${X+c/2}" cy="${Y+c*.55}" r="${c*.5}" fill="url(#glow)" opacity=".45"/>${pic(n,X+c*.09,Y+c*.1,c*.82)}`+[0,1,2,3,4].map(i=>`<rect x="${X+c*(.1+i*.2)-2.6}" y="${Y}" width="5.2" height="${c}" fill="url(#iron)" stroke="#0a0e10" stroke-width=".8" opacity=".97"/>`).join('')+`<rect x="${X}" y="${Y+c*.09}" width="${c}" height="5.4" fill="url(#iron)" stroke="#0a0e10" stroke-width=".8"/><rect x="${X}" y="${Y+c*.86}" width="${c}" height="5.4" fill="url(#iron)" stroke="#0a0e10" stroke-width=".8"/>`};
 return h+cell(x+w*.06,'big-war')+cell(x+w*.54,'big-arc')}
const screens={};
screens['2-title']=()=>{let h=dark+cast(W/2,28,270)+big('The Escape',352,45)+T('Free the Archer. Get out alive.',W/2,384,18,{w:400,a:'middle',c:'#cfd3d4'});
 [['bronze','Easy','Bronze key. Enemies miss a lot.','Unlimited take backs.'],['silver','Medium','Silver key. Enemies slip now and then.','2 take backs.'],['gold','Hard',"Gold key. Enemies don't slip.",'3 minute clock, no take backs.']].forEach(([m,n,a,b],i)=>{const y=414+i*88;h+=`<rect x="16" y="${y}" width="${W-32}" height="80" rx="8" fill="#0d1214" fill-opacity=".85" stroke="#fff" stroke-opacity=".17"/>${key(m,26,y+11,58)}${T(n,98,y+26,17,{c:'#f3f4f4'})}${T(a,98,y+46,14,{w:400,c:'#b9c0c3'})}${T(b,98,y+65,14,{w:400,c:'#b9c0c3'})}`});return h};
screens['3-story']=()=>{let h=dark+cast(W/2,70,265)+T('Your quest',W/2,398,24,{f:'Cinzel',w:700,a:'middle',c:gold});
 [['The Lich King took the castle in the night.','You woke up in a cell, without your shield.'],['The guard left the key in the lock.'],['Free the Archer. Sneak out through the gate.']].reduce((y,p)=>{p.forEach((l,i)=>h+=T(l,W/2,y+i*25,17.5,{w:400,a:'middle'}));return y+p.length*25+13},438);
 return h+cta('Begin',600,true)+cta('How to play',660,false)};
screens['4-alone']=()=>play(S.alone,{say:'Slip past the guard. Free the Archer.',walk:true,info:['war','Warrior',['Up to 2 steps a turn. No shield yet,','so he can be taken from any side.']]});
screens['5-before']=()=>play(S.before,{say:"Step on the door to free the Archer",walk:true,risk:true,was:[[7,6],[7,5]],info:['war','Warrior',['Up to 2 steps a turn. No shield yet,','so he can be taken from any side.']]});
screens['6-free']=()=>`${play({...S.freed,mk:[],sel:null},{say:'',info:['arc','Archer',['Steps 1 or jumps 2. Shoots diagonally,','2 or 3 squares away.']]})}<rect width="${W}" height="${H}" fill="#05080a" opacity=".87"/><rect width="${W}" height="${H*.13}" fill="#000"/><rect y="${H*.87}" width="${W}" height="${H*.13}" fill="#000"/><circle cx="${W/2}" cy="285" r="150" fill="url(#goldglow)"/>${pic('big-arc',W/2-92,190,184,'filter="url(#sh2)"')}${big('The Archer is free',450,33)}${T('Stay close. Get to the gate.',W/2,488,18,{w:400,a:'middle'})}`;
screens['7-together']=()=>play(S.together,{say:'One arrow clears the doorway.',say2:'It also rings the alarm.',walk:true,was:[[5,6],[6,6]],info:['arc','Archer',['Steps 1 or jumps 2. Shoots diagonally,','2 or 3 squares away.']]});
screens['8-alarm']=()=>play({...S.t15,sel:[2,5],mk:S.alarmMarks},{say:'The alarm brought the Assassin.',say2:'Get out, both of you!',was:[[6,6],[5,6]],info:['war','Warrior',['Up to 2 steps a turn. No shield yet,','so he can be taken from any side.']]});
screens['9-out']=()=>{let h=play({...S.t22,mk:[],sel:null},{say:"You're out!",info:['arc','Archer',['']]});h+=`<rect width="${W}" height="${H}" fill="#040708" opacity=".6"/><path d="M0 ${H}V274a14 14 0 0 1 14 -14H${W-14}a14 14 0 0 1 14 14V${H}z" fill="#161d20" stroke="#fff" stroke-opacity=".24"/><circle cx="${W/2}" cy="336" r="80" fill="url(#goldglow)"/>${key('bronze',W/2-54,282,108)}${T('You both got out',W/2,430,25,{f:'Cinzel',w:700,a:'middle'})}`;
 ['22 turns on Easy. The Lich King is already on','the road, with the treasure and your shield.'].forEach((l,i)=>h+=T(l,W/2,460+i*23,16,{w:400,a:'middle',c:C.soft}));
 h+=T('The bronze key is yours.',W/2,524,16,{a:'middle'});
 return h+cta('Next quest: The Road',546,true)+cta('Play Medium for the silver key',606,false)+cta('Play Easy again',666,false,16,186)+cta('Look at the board',666,false,210,186)};
screens['1-map']=()=>{const st={...S.alone,mk:[],sel:null},by=62;let h=`<rect width="${W}" height="${H}" fill="#0c1113"/><image href="${I('bg')}" x="-14" y="0" width="440" height="${H}" preserveAspectRatio="xMidYMid slice"/>${T('The castle',W/2,36,24,{f:'Cinzel',w:700,a:'middle'})}`+board(st,by,{walk:true,nosel:true});
 const dot=(n,x,y)=>`<circle cx="${x}" cy="${y}" r="11.5" fill="#ffe39a" stroke="#17120a" stroke-width="1.5"/>${T(n,x,y+5,14,{a:'middle',c:'#17120a'})}`,P=(r,c)=>[c*CE+CE/2,by+r*CE+CE/2];
 h+=dot(1,...P(9.5,3.35))+dot(2,...P(6,5))+dot(3,...P(2,1))+dot(4,...P(2,5))+dot(5,...P(0,6.9));
 const L=[['Your cell',['You start here, with no shield.']],['The guard',['He walks the same round every turn.']],["The Archer's cell",['Step on the door to open it.']],['Three more guards',['They stand still until a guard falls. Then the','alarm rings, and the Assassin comes.']],['The gate',['Get both heroes out to win.']]];
 let y=by+W+26;L.forEach(([a,b],i)=>{h+=dot(i+1,28,y)+T(a,52,y+3,16,{f:'Cinzel',w:700});b.forEach((l,k)=>h+=T(l,52,y+22+k*19,15,{w:400,c:'#c6ced2'}));y+=44+b.length*7+(b.length-1)*13-1});return h};
{ // what the Warrior can do in the alarm picture
 const p=S.t15.p,at=(r,c)=>p.find(q=>q[0]===r&&q[1]===c);S.alarmMarks=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(!a&&!b)continue;const r=2+a,c=5+b;if(!on(r,c)||M[r][c]==='#')continue;S.alarmMarks.push([r,c,at(r,c)?'c':'m'])}}
const only=process.argv.slice(2);
for(const [n,f] of Object.entries(screens)){if(only.length&&!only.some(o=>n.startsWith(o)))continue;const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs}<defs>${metalDefs}</defs>${f()}</svg>`;
 const r=new Resvg(svg,{fitTo:{mode:'width',value:1236},font:{fontFiles:fs.readdirSync('fonts').map(f=>'fonts/'+f),loadSystemFonts:false,defaultFontFamily:'Inter'}});fs.writeFileSync(`out/${n}.png`,r.render().asPng())}

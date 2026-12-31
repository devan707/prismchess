import {Resvg} from '@resvg/resvg-js';import fs from 'fs';
const src=fs.readFileSync('/home/claude/devan707/prismchess/src/quests/frame/land.js','utf8');const j=src.lastIndexOf('return { draw, field };');
const LAND=(0,eval)(src.slice(0,j).replace(/^export /gm,'')+'return { draw, field, pine, rock, DEFS };'+src.slice(j+24).replace(/^export .*$/gm,'')+';LAND');
const A='/home/user/w/art/',I=n=>'data:image/png;base64,'+fs.readFileSync(A+n+'.png').toString('base64');
const img=(n,x,y,s)=>`<image href="${I(n)}" x="${x-s/2}" y="${y-s}" width="${s}" height="${s}"/>`,glow=(x,y,r,c,o)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g${c})" opacity="${o}"/>`;
const defs=LAND.DEFS+`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0c1d33"/><stop offset="1" stop-color="#1c4a57"/></linearGradient><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2f5b49"/><stop offset="1" stop-color="#14302a"/></linearGradient><radialGradient id="gred"><stop stop-color="#ff4d3d" stop-opacity=".8"/><stop offset="1" stop-color="#ff2a1a" stop-opacity="0"/></radialGradient><radialGradient id="gblue"><stop stop-color="#8fdcff" stop-opacity=".9"/><stop offset="1" stop-color="#58b7ff" stop-opacity="0"/></radialGradient><radialGradient id="gmoon"><stop stop-color="#fffbe6" stop-opacity=".8"/><stop offset="1" stop-color="#cfe6ff" stop-opacity="0"/></radialGradient></defs>`;
function scene(hero,arc){const w=1000,hh=525;let h=`<rect width="${w}" height="${hh}" fill="url(#sky)"/><circle cx="500" cy="120" r="230" fill="url(#gmoon)" opacity=".6"/><circle cx="500" cy="120" r="58" fill="#fffbe9"/>`;
 for(let i=0;i<13;i++)if(Math.abs(i*84-10-500)>70)h+=`<g opacity=".55">${LAND.pine(i*84-10,205,150+(i%3)*22,i)}</g>`;
 h+=`<rect y="262" width="${w}" height="${hh-262}" fill="url(#gr)"/><path d="M-20 ${hh+10}C240 ${hh-60} 200 400 460 330S560 270 505 262h34C640 290 700 330 560 400S420 ${hh-40} 420 ${hh+10}z" fill="#c9ad7e" opacity=".4"/>`;
 for(const [x,y,s,i] of [[60,240,250,1],[205,232,190,2],[800,232,200,1],[945,246,260,2]])h+=LAND.pine(x,y,s,i);
 return h+glow(335,395,150,'blue',.8)+glow(200,420,150,'blue',.8)+(hero?img(hero,335,480,190):'')+(arc?img(arc,190,505,190):'')+glow(800,330,190,'red',.75)}
const svg=b=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 525" width="1000" height="525" fill="none">${defs}${b}</svg>`;
for(const [n,h,a] of [['r-old','warL','princessL'],['r-old2','warL','arcL'],['r-new','heroL','princessL']])fs.writeFileSync(A+n+'.png',new Resvg(svg(scene(h,a))).render().asPng());

const big=h=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 760" width="760" height="760" fill="none">${defs}${glow(380,235,330,'red',.5)+glow(110,430,150,'red',.4)+glow(650,430,150,'red',.4)+glow(270,620,190,'blue',.8)+glow(490,620,190,'blue',.8)+(h?img(h,255,745,270):'')+img('princess',510,745,270)}</svg>`;
for(const [n,h] of [['b-old','war'],['b-new','hero'],['b-empty','']])fs.writeFileSync(A+n+'.png',new Resvg(big(h)).render().asPng());

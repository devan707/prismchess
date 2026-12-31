import {Resvg} from '@resvg/resvg-js';import fs from 'fs';
const src=fs.readFileSync('/home/claude/prismchess/src/quests/frame/land.js','utf8').replace('return { draw };','return { draw, DEFS, U };');const L=eval(src+';LAND'),U=L.U;
const map=["  D      ","~~=~~~~~~","~~=~~~~~~","~~=~~~~~~",".......T.","T..R....T","K...T....","KT.....T.",".........","...T..T..",".T......R"].map(l=>l.replace('D',' '));
const road=[[10,4],[9,4],[8,4],[7,3],[6,2],[5,2],[4,2]];const I=n=>'data:image/png;base64,'+fs.readFileSync('/root/work/art/'+n+'.png').toString('base64');
const W=9*U,H=11*U,TOP=74,c=([r,k])=>[(k+.5)*U,(r+.5)*U];
const land=L.draw(map,road,[]).replace(/^<svg[^>]*>|<\/svg>$/g,'').replace('class="span"','display="none"');
const pic=(n,p,s,op=1)=>{const[x,y]=c(p);return `<image href="${I(n)}" x="${x-s/2}" y="${y-s*.54}" width="${s}" height="${s}" opacity="${op}"/>`};
const glow=(p,r,id,o=1)=>{const[x,y]=c(p);return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})" opacity="${o}"/>`};
const eyes=(p,s)=>{const[x,y]=c(p);return [[.414,.412,16],[.598,.395,-16]].map(([a,b,r])=>`<g transform="translate(${x-s/2+a*s} ${y-s*.54+b*s}) rotate(${r})"><ellipse rx="${s*.13}" ry="${s*.09}" fill="#ff2a1a" opacity=".45"/><ellipse rx="${s*.06}" ry="${s*.034}" fill="#ff5a40"/><ellipse rx="${s*.016}" ry="${s*.026}" fill="#ffe3b0"/></g>`).join('')};
const Wp=[7,2],Ap=[6,2],low=[[8,0],[8,4],[9,2]],far=[[8,6],[7,8],[8,8],[9,5],[9,7]];const [tx,ty]=c(Wp);
let h=`<g transform="translate(0 ${TOP})">${land}<rect width="${W}" height="${H}" fill="#04101a" mask="url(#dark)" opacity=".74"/>`;
h+=`<rect x="${U*1+1.5}" y="${U*6+1.5}" width="${U*3-3}" height="${U*3-3}" rx="7" fill="url(#fire)" opacity=".55"/><rect x="${U*1+1.5}" y="${U*6+1.5}" width="${U*3-3}" height="${U*3-3}" rx="7" fill="none" stroke="#ffd27a" stroke-width="2.2" opacity=".95"/>`;
for(const p of far)h+=glow(p,U*.55,'mist',.5)+pic('sideL',p,U*.86,.82);
for(const p of low){const[x,y]=c(p);h+=glow(p,U*.8,'red')+pic('wolf',p,U*.98)+eyes(p,U*.98)}
{const[x,y]=c([6,1]);h+=`<circle cx="${x}" cy="${y}" r="${U*.55}" fill="url(#fire)"/><image href="${I('shield-silver')}" x="${x-U*.38}" y="${y-U*.4}" width="${U*.76}" height="${U*.76}"/>`}
h+=glow(Ap,U*.62,'blue')+pic('arc',Ap,U*.98)+glow(Wp,U*.62,'blue')+pic('war',Wp,U*.98);
// the torch in his hand, and how many hounds it holds off
{const x=tx+U*.4,y=ty-U*.12;h+=`<circle cx="${x}" cy="${y-9}" r="15" fill="url(#fire)"/><path d="M${x-2} ${y+16}L${x-3} ${y}h6L${x+2} ${y+16}z" fill="#8a5a2e" stroke="#0a0f11" stroke-width="1.2"/><path d="M${x} ${y-19}c6 7 8 10 6 15-1 4-4 5-6 5s-5-1-6-5c-1-4 1-6 3-8 1 2 2 2 3-7z" fill="#ff9a2e" stroke="#0a0f11" stroke-width="1.1"/><path d="M${x} ${y-9}c3 4 3 6 2 8-1 1-3 1-4 0-1-2 0-4 2-8z" fill="#fff0a8"/>`}
const badge=(x,y,t)=>`<circle cx="${x}" cy="${y}" r="8.5" fill="#ffe08a" stroke="#0a0f11" stroke-width="1.6"/><text x="${x}" y="${y+4}" font-family="Inter" font-weight="700" font-size="11.5" text-anchor="middle" fill="#14181a">${t}</text>`;
h+=badge(tx+U*.72,ty+U*.3,3)+`<image href="${I('bow')}" x="${U*2.03}" y="0" width="${U*.95}" height="${U*.95}"/></g>`;
const defs=`<defs><mask id="dark"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${tx}" cy="${ty}" r="${U*2.7}" fill="url(#hole)"/><circle cx="${U*6.6}" cy="${U*2.3}" r="${U*1.7}" fill="url(#hole)"/></mask><radialGradient id="hole"><stop stop-color="#000"/><stop offset=".55" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><radialGradient id="fire"><stop stop-color="#ffd98a" stop-opacity=".95"/><stop offset="1" stop-color="#ff9a3d" stop-opacity=".12"/></radialGradient><radialGradient id="red"><stop stop-color="#ff3d2d" stop-opacity=".7"/><stop offset="1" stop-color="#ff2a1a" stop-opacity="0"/></radialGradient><radialGradient id="blue"><stop stop-color="#8fdcff" stop-opacity=".8"/><stop offset="1" stop-color="#58b7ff" stop-opacity="0"/></radialGradient><radialGradient id="mist"><stop stop-color="#b9d4e6" stop-opacity=".5"/><stop offset="1" stop-color="#b9d4e6" stop-opacity="0"/></radialGradient></defs>`;
const F=TOP+H+10;const t=(y,s,z,col,w=600)=>`<text x="${W/2}" y="${y}" font-family="Inter" font-weight="${w}" font-size="${z}" text-anchor="middle" fill="${col}">${s}</text>`;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${F}" width="${W*3}" height="${F*3}" fill="none">${defs}<rect width="${W}" height="${F}" fill="#071216"/>${t(32,'The torch holds off 3 hounds. 3 are crouched.',15,'#fff')}${t(54,'One more, and they lunge into the light.',13.5,'#c9d4d8')}${h}</svg>`;
fs.writeFileSync('/root/work/torch/moment.png',new Resvg(svg,{font:{fontFiles:fs.readdirSync('fonts').map(f=>'fonts/'+f),loadSystemFonts:false,defaultFontFamily:'Inter'}}).render().asPng());

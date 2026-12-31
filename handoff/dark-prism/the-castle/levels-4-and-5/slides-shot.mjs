// stills of the slideshows at 360 px: node slides-shot.mjs out.png  (pngs of the pictures in /tmp/png)
import fs from 'fs';import {createRequire} from 'module';import {execFileSync} from 'child_process';const {Resvg}=createRequire('/home/user/castle/')('@resvg/resvg-js');
const src=fs.readFileSync('../page/game.js','utf8'),b=f=>'data:image/png;base64,'+fs.readFileSync('/tmp/png/'+f+'.png').toString('base64');
const get=n=>eval(src.match(new RegExp(`const ${n} = (\\[[^]*?\\n\\]);`))[1]);const NAMES={hero:['The hero','who-hero'],princess:['The princess','who-princess'],wizard:['The Wizard','who-wizard'],queen:['The queen','who-queen-dark'],uncle:['The uncle','who-uncle'],king:['The king','who-king']};
const F=['OPENING','BETWEEN','EDGE','ENDING'].flatMap(get),W=348,H=W*13/11;
const wrap=(t,w,s)=>execFileSync('python3',['-c',`from PIL import ImageFont;import sys
f=ImageFont.truetype('/home/user/castle/inter-latin-600-normal.ttf',100);o=[];l=''
for w in sys.argv[1].split():
    n=(l+' '+w).strip()
    if f.getlength(n)*${s}/100>${w} and l: o.append(l);l=w
    else: l=n
print('\\n'.join(o+[l]))`,t]).toString().trim().split('\n');
let h='';const per=8;F.forEach((s,i)=>{const X=(i%per)*360+6,Y=Math.floor(i/per)*640+8,[name,face]=NAMES[s.who]||[],c=!s.alone&&face;h+=`<svg x="${X}" y="${Y}" width="${W}" height="630"><rect width="${W}" height="630" fill="#150d2b"/><text x="0" y="30" font-family="Cinzel" font-weight="700" font-size="20" fill="#f4f1fb">${s.past?'Years ago':'The Castle'}</text><svg y="52" width="${W}" height="${H}"><image href="${b(s.pic)}" width="${W}" height="${H}" preserveAspectRatio="xMidYMin slice"/>`;
if(s.past)h+=`<radialGradient id="z${i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${W/2} ${H*.42}) scale(${W*.66} ${H*.6})"><stop offset=".42" stop-color="#d9cdb4" stop-opacity="0"/><stop offset=".7" stop-color="#d9cdb4" stop-opacity=".18"/><stop offset="1" stop-color="#d9cdb4" stop-opacity=".48"/></radialGradient><rect width="${W}" height="${H}" fill="url(#z${i})"/>`;
h+=`</svg><svg y="${60+H}" width="${W}" height="146"><rect x=".5" y=".5" width="347" height="145" rx="12" fill="#120b26" stroke="#eebb55" stroke-opacity=".67"/>`;const L=wrap(s.say,name?170:278,16.2),top=73-(L.length*21+(name?25:0))/2;if(c)h+=`<image href="${b(face)}" x="1" y="1" width="127" height="144" preserveAspectRatio="xMidYMid slice"/>`;if(name)h+=`<text x="142" y="${top+15}" font-family="Cinzel" font-weight="700" font-size="16" fill="#f0cf86">${name}</text>`;
L.forEach((t,j)=>h+=`<text x="${name?142:174}" ${name?'':'text-anchor="middle"'} y="${top+(name?25:0)+16+j*21}" font-family="Inter" font-weight="600" font-size="16.2" fill="#fff">${t}</text>`);h+=`</svg></svg>`});
fs.writeFileSync(process.argv[2],new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${per*360+6}" height="1290"><rect width="3000" height="1290" fill="#000"/>${h}</svg>`,{font:{fontFiles:['cinzel-latin-700-normal','inter-latin-600-normal'].map(f=>`/home/user/castle/${f}.ttf`),loadSystemFonts:false}}).render().asPng());

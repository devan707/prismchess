import {Resvg} from '@resvg/resvg-js'; import fs from 'fs'; import {execSync} from 'child_process';
const R='/home/claude/devan707/prismchess/src/quests/frame/img/';
const b=(f)=>{execSync(`python3 -c "from PIL import Image;Image.open('${f}').convert('RGBA').save('/tmp/x.png')"`);return 'data:image/png;base64,'+fs.readFileSync('/tmp/x.png').toString('base64')};
const ske=b(R+'ske.webp'),lich=b(R+'big-lich.webp');
const defs=`<defs>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7f9"/><stop offset=".5" stop-color="#aeb9c2"/><stop offset="1" stop-color="#6a757e"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3524"/><stop offset=".45" stop-color="#94714b"/><stop offset="1" stop-color="#3b2a1c"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6cf9b"/><stop offset=".5" stop-color="#a88549"/><stop offset="1" stop-color="#5f4520"/></linearGradient>
<linearGradient id="blk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b4b52"/><stop offset=".4" stop-color="#232327"/><stop offset="1" stop-color="#101013"/></linearGradient><linearGradient id="iron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9c3cb"/><stop offset=".45" stop-color="#77828b"/><stop offset="1" stop-color="#3c454c"/></linearGradient></defs>`;
// a crossbow seen from above, pointing up, in a 200 box around 0,0
const parts=`<path id="limb" d="M-96 34C-84 -14 -44 -40 0 -40S84 -14 96 34L84 38C70 2 38 -16 0 -16S-70 2 -84 38Z" fill="url(#steel)"/>
<path d="M-90 35L0 30L90 35" fill="none" stroke="#f5efe0" stroke-width="5"/>
<path d="M-13 -52H13V96a13 13 0 0 1 -26 0Z" fill="url(#wood)"/>
<path d="M-17 -44H17V-12H-17Z" fill="url(#gold)"/>
<path d="M-4 -92H4V34H-4Z" fill="#f2ead8"/><path d="M0 -124L17 -86L0 -94L-17 -86Z" fill="url(#steel)"/>`;
const outline=(g,w,c)=>`<g fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${g.replace(/fill="[^"]*"/g,'').replace(/stroke="[^"]*"/g,'').replace(/stroke-width="[^"]*"/g,'')}</g>`;
const bow=(x,y,s,rot,glow='#d5d6ea')=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${outline(parts,24,glow)}${outline(parts,13,'#0b0b0f')}${parts}</g>`;
const hat='<g transform="translate(X Y) scale(S)">'+`<path d="M-128 6C-120 -8 -92 -14 -78 -18C-74 -78 -40 -104 0 -104S74 -78 78 -18C92 -14 120 -8 128 6C100 20 50 26 0 26S-100 20 -128 6Z" fill="#d5d6ea" stroke="#d5d6ea" stroke-width="20" stroke-linejoin="round"/><path d="M-128 6C-120 -8 -92 -14 -78 -18C-74 -78 -40 -104 0 -104S74 -78 78 -18C92 -14 120 -8 128 6C100 20 50 26 0 26S-100 20 -128 6Z" fill="url(#iron)" stroke="#0b0b0f" stroke-width="9" stroke-linejoin="round"/><path d="M-78 -18C-40 -6 40 -6 78 -18" fill="none" stroke="#0b0b0f" stroke-width="8"/><path d="M0 -102V-10" stroke="#5f6971" stroke-width="7"/>`+'</g>';
const H=(x,y,s)=>hat.replace('X',x).replace('Y',y).replace('S',s);
const V={
 a:`<image href="${ske}" x="14" y="58" width="318" height="376"/>${H(172,142,1.05)}${bow(288,296,1.36,45)}`,
};
for(const [k,v] of Object.entries(V))fs.writeFileSync(`xbow/${k}.png`,new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 440">${defs}${v}</svg>`).render().asPng());

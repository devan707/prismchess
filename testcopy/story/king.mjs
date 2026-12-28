// Only the king's fall in Dungeon Raid, in one page, for the test copy: the game's own tale.js, words, pictures and sounds. bun king.mjs [out.html]
import fs from 'fs';
const A=process.env.REPO??'/home/claude/prismchess',R=A+'/src/quests/frame/',rd=f=>fs.readFileSync(R+f,'utf8'),b64=(f,t)=>`data:${t};base64,`+fs.readFileSync(f).toString('base64');
const F=process.env.FONTS??'/mnt/project-files/prism-chess-1.3/quests/the-escape/source/fonts/',strip=c=>c.replace(/^import .*$/gm,'').replace(/^export /gm,'');
const {TALES,PAINTED,cardsFor}=await import(R+'tales.js'),fell=TALES['dungeon-raid'].fell,files=new Set();
for(const gone of [[],['princess'],['princess','warrior']])for(const c of cardsFor(fell,gone)){const p=PAINTED[c.pic];for(const f of [p.file,p.under,p.grows])if(f)files.add(f)}
const art=Object.fromEntries([...files].map(n=>[n,b64(R+`img/${n}.webp`,'image/webp')])),sound=Object.fromEntries(['memory','dusk'].map(n=>[n,b64(R+`sfx/${n}.mp3`,'audio/mpeg')]));
const font=(n,w,f)=>`@font-face{font-family:${n};font-weight:${w};src:url(${b64(F+f,'font/ttf')})}`;
fs.writeFileSync(process.argv[2]??'king.html',`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The king's fall</title><style>${font('Cinzel',700,'cinzel-latin-700-normal.ttf')}${font('Inter',600,'inter-latin-600-normal.ttf')}
html,body{height:100%;margin:0;background:#05060c;color:#f3f5f8;font:600 18px/1.5 Inter,sans-serif}.end{min-height:100%;box-sizing:border-box;display:grid;place-content:center;gap:16px;text-align:center;padding:24px}.end button,.end a{font:inherit;color:#1b1407;background:#eebb55;border:0;border-radius:10px;padding:14px 22px;text-decoration:none}.end a{background:none;color:#9fb4cf}
${/^svg\{.*\}$/m.exec(rd('style.css'))[0]}
${rd('tale.css')}</style></head><body><div id="r"></div><script>{const art=${JSON.stringify(art)},sound=${JSON.stringify(sound)};
${strip(rd('tales.js'))}
${strip(rd('tale.js'))}
const r=document.getElementById('r'),hear=n=>{const a=new Audio(sound[n]);a.volume=.5;a.play().catch(()=>{})},calm=matchMedia('(prefers-reduced-motion:reduce)').matches||location.search==='?still';
const go=async(from=0)=>{await tellTale(r,cardsFor(TALES['dungeon-raid'].fell),{art,hear,calm,from});r.innerHTML='<div class="end"><p>That\\'s the king\\'s fall.</p><button>Once more</button><a href="/try">Back to the list</a></div>';r.querySelector('button').onclick=()=>go()};
// The first tap lets the sounds play. #5 starts at the fifth line, to look at one.
const at=/^#(\\d+)$/.exec(location.hash);if(at)go(+at[1]-1);else{r.innerHTML='<div class="end"><p>The Warrior strikes the Lich King down.</p><button>See what happens</button></div>';r.querySelector('button').onclick=()=>go()}}</script></body></html>`);

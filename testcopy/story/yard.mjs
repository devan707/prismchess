// Only the practice yard, in one page, for the test copy: the game's own yard.js, words, pictures and sounds. bun page.mjs [out.html]
import fs from 'fs';
const A=process.env.REPO??'/home/claude/prismchess',R=A+'/src/quests/frame/',rd=f=>fs.readFileSync(R+f,'utf8'),b64=(f,t)=>`data:${t};base64,`+fs.readFileSync(f).toString('base64');
const F=process.env.FONTS??'/mnt/project-files/prism-chess-1.3/quests/the-escape/source/fonts/',strip=c=>c.replace(/^import .*$/gm,'').replace(/^export /gm,'');
const art=Object.fromEntries(['big-king','big-brother','big-hawk','big-princess','big-war-sword','who-king','who-brother','who-princess','who-warrior'].map(n=>[n,b64(R+`img/${n}.webp`,'image/webp')]));
const sound=Object.fromEntries([...['birds','clash','clash-soft','dusk'].map(n=>[n,R+`sfx/${n}.mp3`]),...['hit-arrow','hit-stone','launch-arrow','move','step-stone'].map(n=>[n,A+`/src/assets/sfx/${n}.mp3`])].map(([n,f])=>[n,b64(f,'audio/mpeg')]));
const font=(n,w,f)=>`@font-face{font-family:${n};font-weight:${w};src:url(${b64(F+f,'font/ttf')})}`;
fs.writeFileSync(process.argv[2]??'yard.html',`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The practice yard</title><style>${font('Cinzel',700,'cinzel-latin-700-normal.ttf')}${font('Inter',600,'inter-latin-600-normal.ttf')}
html,body{height:100%;margin:0;background:#05060c;color:#f3f5f8;font:600 18px/1.5 Inter,sans-serif}.end{height:100%;display:grid;place-content:center;gap:16px;text-align:center;padding:24px}.end button,.end a{font:inherit;color:#1b1407;background:#eebb55;border:0;border-radius:10px;padding:14px 22px;text-decoration:none}.end a{background:none;color:#9fb4cf}
${rd('tale.css')}${rd('yard.css')}</style></head><body><div id="r"></div><script>{const art=${JSON.stringify(art)},sound=${JSON.stringify(sound)};
${strip(rd('tales.js'))}
${strip(rd('yard.js'))}
const r=document.getElementById('r'),hear=(n,v=.5)=>{const a=new Audio(sound[n]);a.volume=v;a.play().catch(()=>{});return a};
const go=async()=>{let taps=0;const t=Date.now(),tap=e=>{if(e.target.closest('.yd-here'))taps++};r.addEventListener('click',tap,true);const skipped=await playYard(r,TALES.beginning.yard,{art,hear,names:TALES.beginning.names,calm:matchMedia('(prefers-reduced-motion:reduce)').matches});r.removeEventListener('click',tap,true);
r.innerHTML='<div class="end"><p>'+(skipped?'Skipped.':taps+' taps, '+Math.round((Date.now()-t)/1000)+' seconds. Next comes the window.')+'</p><button>Once more</button><a href="/try">Back to the list</a></div>';r.querySelector('button').onclick=go};
// #say-2 begins at the step with that number, #knee holds the king on one knee
const at=location.hash.match(/say-(\d)/);if(at)playYard(r,TALES.beginning.yard.slice(+at[1]),{art,hear,names:TALES.beginning.names,night:+at[1]>5});else if(location.hash==='#knee'){playYard(r,[{who:'princess',line:'Father, you let him win.'}],{art,names:TALES.beginning.names});setTimeout(()=>{r.querySelector('.yd-warrior').style.top=(46+80)*100/286+'%';r.querySelector('.yd-king img').classList.add('yd-knee')},500)}else go()}</script></body></html>`);

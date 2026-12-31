import fs from 'fs';import {build} from './page2.mjs';
const R='/root/work/live/src/',O='/home/user/road/';
const names=['capture','checkmate','explosion','fire-breath','hit-fire','launch-arrow','lightning','magic-burst','move','raise','sparkle'];
const sfx=Object.fromEntries(names.map(n=>[n,'data:audio/mpeg;base64,'+fs.readFileSync(R+`assets/sfx/${n}.mp3`).toString('base64')]));
for(const f of fs.readdirSync(R+'quests/frame/sfx'))sfx[f.replace('.mp3','')]='data:audio/mpeg;base64,'+fs.readFileSync(R+'quests/frame/sfx/'+f).toString('base64');
fs.mkdirSync(O+'music',{recursive:true});for(const f of ['opening','road-1','road-2','road-3'])fs.copyFileSync(R+`quests/frame/music/${f}.mp3`,O+`music/${f}.mp3`);
let h=build('the-road','The Road',{head:'<title>The Road, test version</title><style>.end [data-do=share],.end .rate,.end .word{display:none!important}</style><meta name="claude:search" content="A playable test version of The Road, level two of Dark Prism, a turn based chess quest. You lead two chess heroes through a night forest while hounds creep closer and only the light of short lived torches keeps them off, burn a path through the brush and a marching line of skeletons with flaming arrows, and hold out at a broken bridge until a Wizard comes. Dark, moonlit board seen from above, made for a phone. Also: puzzle, tactics game, chess variant.">',sfx,levels:['normal'],sound:{effects:1,music:1},music:['','music/road-1.mp3','music/road-2.mp3','music/road-3.mp3','music/opening.mp3']});
const swap=(a,b)=>{if(h.split(a).length!==2)throw Error('not once: '+a.slice(0,60));h=h.replace(a,()=>b)};
// The app around the quest isn't here, so the page answers for it.
swap('function send(message) { parent.postMessage({ quest: QUEST.id, ...message }, window.origin); }',`function send(m) {
  if (m.sound) { const on = HOST.sound.effects; HOST.sound = on ? { effects: 0, music: 0 } : { effects: 1, music: 1 }; film?.(); music(SOUND.stage, true); if ($("over").querySelector("[data-do=sound]")) menu(); }
  if (m.won) { try { const k = "road-test:won", w = JSON.parse(localStorage.getItem(k) || "[]"); if (!w.includes(m.won.level)) localStorage.setItem(k, JSON.stringify([...w, m.won.level])); } catch {} }
}
try { HOST.won = JSON.parse(localStorage.getItem("road-test:won") || "[]"); } catch {}`);
swap('const calm = HOST.calm;','const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;');
const at=h.indexOf('function showPrize()'),end=h.indexOf('\n',at);h=h.slice(0,at)+'function showPrize() { const e = $("prize"); if (e) e.innerHTML = "<p>In the real game this goes on your page. This is only a test, so nothing is saved there.</p>"; }'+h.slice(end);

// The approved pieces and title picture without his armor, live in the real game since Dec 28, 9:05 PM.
const H='/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/',b64=f=>'data:image/webp;base64,'+fs.readFileSync(f).toString('base64'),I=R+'quests/frame/img/';
for(const [a,b] of [['war-sword','pieces/hero-grayhair-sword'],['war','pieces/hero-grayhair'],['big-war','pieces/big-hero-grayhair'],['big-road','covers/big-road']]){const was=b64(I+a+'.webp');if(!h.includes(was)){console.log('not on the page:',a);continue}h=h.split(was).join(b64(H+b+'.webp'))}
fs.writeFileSync(O+'index.html',h);console.log(h.length/1e6,'MB',h.match(/data:/g).length);

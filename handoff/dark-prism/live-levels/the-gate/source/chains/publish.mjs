import fs from 'fs';import {build} from './page.mjs';
const R='/home/claude/prismchess/src/',O='/home/user/gate-chains/';
const names=['capture','checkmate','explosion','fire-breath','hit-fire','launch-arrow','lightning','magic-burst','move','raise','sparkle'];
const sfx=Object.fromEntries(names.map(n=>[n,'data:audio/mpeg;base64,'+fs.readFileSync(R+`assets/sfx/${n}.mp3`).toString('base64')]));
for(const f of fs.readdirSync(R+'quests/frame/sfx'))sfx[f.replace('.mp3','')]='data:audio/mpeg;base64,'+fs.readFileSync(R+'quests/frame/sfx/'+f).toString('base64');
fs.mkdirSync(O+'music',{recursive:true});for(const f of ['suspense-1','suspense-2','suspense-3'])fs.copyFileSync(R+`quests/frame/music/${f}.mp3`,O+`music/${f}.mp3`);
let h=build('the-gate','The Gate',{head:'<title>The Gate with three chains, test version</title><style>.end [data-do=share],.end .rate,.end .word{display:none!important}</style><meta name="claude:search" content="A second playable test version of The Gate, level three of Dark Prism, a turn based chess quest. The Warrior, the Archer and the Wizard each have to pull a chain at a barred gate in the mountain, one after the other, while soldiers they knock down leave numbered bones and get up again unless a hero stands on them. Dark, wintry board seen from above, made for a phone. Also: puzzle, tactics game, chess variant.">',sfx,sound:{effects:1,music:1},music:['','music/suspense-1.mp3','music/suspense-2.mp3','music/suspense-3.mp3','']});
const swap=(a,b)=>{if(h.split(a).length!==2)throw Error('not once: '+a.slice(0,60));h=h.replace(a,()=>b)};
// The app around the quest isn't here, so the page answers for it.
swap('function send(message) { parent.postMessage({ quest: QUEST.id, ...message }, window.origin); }',`function send(m) {
  if (m.sound) { const on = HOST.sound.effects; HOST.sound = on ? { effects: 0, music: 0 } : { effects: 1, music: 1 }; film?.(); music(SOUND.stage, true); if ($("over").querySelector("[data-do=sound]")) menu(); }
  if (m.won) { try { const k = "gate-chains-test:won", w = JSON.parse(localStorage.getItem(k) || "[]"); if (!w.includes(m.won.level)) localStorage.setItem(k, JSON.stringify([...w, m.won.level])); } catch {} }
}
try { HOST.won = JSON.parse(localStorage.getItem("gate-chains-test:won") || "[]"); } catch {}`);
swap('const calm = HOST.calm;','const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;');
const at=h.indexOf('function showPrize()'),end=h.indexOf('\n',at);h=h.slice(0,at)+'function showPrize() { const e = $("prize"); if (e) e.innerHTML = "<p>In the real game this goes on your page. This is only a test, so nothing is saved there.</p>"; }'+h.slice(end);

fs.writeFileSync(O+'index.html',h);console.log(h.length/1e6,'MB',h.match(/data:/g).length);

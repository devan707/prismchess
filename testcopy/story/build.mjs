// The whole story to tap through, in one page: the game's own cards, words and films (tales.js, tale.js, tale.css, dungeons.js),
// with a short screen for each stretch of play. bun build.mjs [out.html]. Needs the game's code (branch dark-prism).
import fs from 'fs';
const R=(process.env.REPO??'/home/claude/prismchess')+'/src/quests/frame/',rd=f=>fs.readFileSync(R+f,'utf8'),b64=(f,t)=>`data:${t};base64,`+fs.readFileSync(f).toString('base64');
const {TALES,PAINTED}=await import(R+'tales.js'),{DUNGEONS}=await import(R+'dungeons.js');
const D=Object.fromEntries(DUNGEONS.map(d=>[d.id,{...d,story:{...d.story,...d.told}}]));
const F=process.env.FONTS??'/mnt/project-files/prism-chess-1.3/quests/the-escape/source/fonts/';
const quest=(id,when)=>{const q=D[id];return [{kind:'level',id,name:q.name,aim:q.story.aim,cover:id},...(q.opening?[{kind:'film',film:{...q.opening,shots:q.opening.shots.map(s=>({...s}))},name:q.name,tape:'opening'}]:[]),...(TALES[id].start?[{kind:'cards',tale:[id,'start']}]:[]),{kind:'mission',name:q.name,heading:q.story.heading??'Your mission',lines:q.story.mission,steps:(q.intro??[]).filter(x=>x.say).map(x=>x.say)},...when]};
const play=(text,face,title)=>({kind:'play',text,face,title});
const PARTS=[
 {name:'The beginning',scenes:[{kind:'film',film:TALES.beginning.film,name:'Dark Prism',tape:'beginning'},{kind:'yard',who:Object.fromEntries(TALES.beginning.yard.filter(x=>x.line).map(x=>[x.who,x.line]))},{kind:'cards',tale:['beginning']}]},
 {name:'The Escape',scenes:quest('the-escape',[play('You pry your cell open, slip past the guards and unlock the princess\'s cell.'),{kind:'cards',tale:['the-escape','freed']},play(D['the-escape'].story.armed[1],'face-sword',D['the-escape'].story.armed[0]),play('You both make it out of the castle gate.'),{kind:'cards',tale:['the-escape','won']}])},
 {name:'The Road',scenes:quest('the-road',[play('The wind blows out every torch, and the hounds get one of you. Then a burst of light drives them off.'),{kind:'cards',tale:['the-road','late']},play('Your Warrior gets close to the guard who carries his shield.'),{kind:'cards',tale:['the-road','shield']},play('All three of you make it over the bridge.'),{kind:'cards',tale:['the-road','won']}])},
 {name:'The campfire',scenes:[play('A stop on the map between The Road and The Gate. There\'s nothing to play here.',null,'The campfire'),{kind:'cards',tale:['campfire']}]},
 {name:'The Gate',scenes:quest('the-gate',[play('A soldier you already beat gets back up.'),{kind:'cards',tale:['the-gate','risen']},play('All three chains are pulled, and the gate goes up.'),{kind:'cards',tale:['the-gate','won']}])},
 {name:'Dungeon Raid',scenes:quest('dungeon-raid',[play('You fight your way to the chest, and the Lich King falls.'),{kind:'cards',tale:['dungeon-raid','fell']},play('You lift the chest, a dragon wakes up, and you run for the door with it.'),{kind:'cards',tale:['dungeon-raid','won']}])},
];
const ELSE=[
 ['The Gate, a soldier gets up, and your Warrior has fallen',['the-gate','risen'],['warrior']],
 ['The Gate opens, and your Warrior has fallen',['the-gate','won'],['warrior']],
 ['The Gate opens, and the princess has fallen',['the-gate','won'],['princess']],
 ['The Gate opens, and only the Wizard is left',['the-gate','won'],['princess','warrior']],
 ['The Lich King falls, and the princess has fallen',['dungeon-raid','fell'],['princess']],
 ['The Lich King falls, and only the Wizard is left',['dungeon-raid','fell'],['princess','warrior']],
 ['The Lich King is still standing when you reach the way out',['dungeon-raid','behind'],[]],
];
const names=new Set(['open-1-castle','open-2-capture','open-3-cell','open-4-loose-bar','face-captive','face-sword','who-princess','who-king','who-warrior','who-brother']);for(const p of Object.values(PAINTED))for(const f of [p.file,p.under,p.grows])if(f)names.add(f);
const art=Object.fromEntries([...names].map(n=>[n,b64(R+`img/${n}.webp`,'image/webp')]));
art.yard=b64(new URL('./yard.webp',import.meta.url).pathname,'image/webp');
const cover=Object.fromEntries(['the-escape','the-road','the-gate','dungeon-raid'].map(n=>[n,b64(R+`../../assets/quests/${n}.webp`,'image/webp')]));
const tape={opening:b64(R+'music/opening.mp3','audio/mpeg'),beginning:b64(R+'music/beginning.mp3','audio/mpeg')},sound=Object.fromEntries(['hound-howl','memory','dusk'].map(n=>[n,b64(R+`sfx/${n}.mp3`,'audio/mpeg')]));
const strip=c=>c.replace(/^import .*$/gm,'').replace(/^export /gm,'');
const page=fs.readFileSync(new URL('./page.html',import.meta.url),'utf8');
const put={FONTS:`@font-face{font-family:Cinzel;font-weight:700;src:url(${b64(F+'cinzel-latin-700-normal.ttf','font/ttf')})}@font-face{font-family:Inter;font-weight:400;src:url(${b64(F+'inter-latin-400-normal.ttf','font/ttf')})}@font-face{font-family:Inter;font-weight:600;src:url(${b64(F+'inter-latin-600-normal.ttf','font/ttf')})}`,
 TALECSS:rd('tale.css'),DATA:`const PARTS=${JSON.stringify(PARTS)},ELSE=${JSON.stringify(ELSE)},art=${JSON.stringify(art)},cover=${JSON.stringify(cover)},tape=${JSON.stringify(tape)},sound=${JSON.stringify(sound)};`,CODE:strip(rd('tales.js'))+'\n'+strip(rd('tale.js'))};
const out=page.replace(/\/\*(FONTS|TALECSS|DATA|CODE)\*\//g,(_,k)=>put[k]);const to=process.argv[2]??'story.html';fs.writeFileSync(to,out);
console.log(to,(out.length/1e6).toFixed(2)+' MB',PARTS.map(p=>p.name+' '+p.scenes.length).join(', '));

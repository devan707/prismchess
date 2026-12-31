// Puts the quest page together the way page.ts does, with everything inside one file.
import fs from 'fs';import path from 'path';
const S='/home/claude/prismchess/src/quests/frame/',rd=f=>fs.readFileSync(S+f,'utf8'),b64=(f,t)=>`data:${t};base64,`+fs.readFileSync(f).toString('base64');
const art=Object.fromEntries(fs.readdirSync(S+'img').map(f=>[f.replace('.webp',''),b64(S+'img/'+f,'image/webp')]));
// The princess's new pictures, until they are in the code.
const N='/mnt/project-files/prism-chess-1.3/dungeon/cover/new-princess/';for(const f of ['arc','uarc','big-arc'])art[f]=b64(N+f+'.webp','image/webp');
const ts=rd('page.ts');const BODY=ts.slice(ts.indexOf('const BODY = `')+14,ts.lastIndexOf('`'));
export function build(id,name,o={}){const script=c=>c.replace(/^export /gm,'');
 const B='/home/claude/prismchess/src/assets/badges/',k=id==='the-road'?'shield':id==='the-gate'?'helm':'key';
 const HOST={quest:id,name,save:'pc:quest:'+id,sound:{effects:0,music:0},calm:false,levels:id==='dungeon-raid'?['easy','normal','hard','impossible']:['easy','normal','hard'],won:[],chests:id==='dungeon-raid'?Object.fromEntries(['easy','normal','hard','impossible'].map(l=>[l,art['big-chest-'+l]])):{easy:b64(B+`bronze-${k}.webp`,'image/webp'),normal:b64(B+`silver-${k}.webp`,'image/webp'),hard:b64(B+`gold-${k}.webp`,'image/webp')},art,sfx:{},music:['','','','',''],engine:script(rd('engine.js'))+`\nself.onmessage = e => self.postMessage({ id: e.data.id, move: Dungeon.answer(e.data.quest, e.data.moves, e.data.level) });`,...o};
 const css=rd('style.css').replace(/url\(img\/([\w-]+)\.webp\)/g,(_,n)=>`url(${art[n]})`);
 const fonts=['Cinzel','Inter'].map(f=>`@font-face{font-family:${f};src:url(${b64('/root/draw/'+(f==='Cinzel'?'cinzel-latin-700-normal':'inter-latin-600-normal')+'.ttf','font/ttf')})}`).join('');
 const code=[`const HOST = ${JSON.stringify(HOST).replace(/</g,'\\u003c')};`,...['engine.js','dungeons.js','words.js','land.js','scenes.js','game.js'].map(f=>script(rd(f)))].join('\n')+(o.tail??'');
 return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${o.head??""}<style>${fonts}${css}</style></head><body>${BODY.replace('$NAME',name)}<script>${code}</script></body></html>`}

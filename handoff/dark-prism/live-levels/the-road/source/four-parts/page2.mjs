// Puts the quest page together the way page.ts does, with everything inside one file.
import fs from 'fs';import path from 'path';
const S='/root/work/live/src/quests/frame/',rd=f=>fs.readFileSync(S+f,'utf8'),b64=(f,t)=>`data:${t};base64,`+fs.readFileSync(f).toString('base64');
const art=Object.fromEntries(fs.readdirSync(S+'img').filter(f=>!/^tale-(?!road)|^big-(brother|king|hawk|lich|dra|cells|gate|chest)|^open-|^dark|^light|^big-war-sword/.test(f)).map(f=>[f.replace('.webp',''),b64(S+'img/'+f,'image/webp')]));
for(const [k,o] of [['arc','princess'],['big-arc','big-princess'],['uarc','uprincess']])if(art[o])art[k]=art[o];
const ts=rd('page.ts');const BODY=ts.slice(ts.indexOf('const BODY = `')+14,ts.lastIndexOf('`'));
export function build(id,name,o={}){const script=c=>c.replace(/^import .*$/gm,'').replace(/^export /gm,'');
 const B='/root/work/live/src/assets/badges/',k=id==='the-road'?'shield':'key';
 const HOST={quest:id,name,tale:true,save:'pc:quest:'+id,sound:{effects:0,music:0},calm:false,levels:id==='dungeon-raid'?['easy','normal','hard','impossible']:['easy','normal','hard'],won:[],chests:id==='dungeon-raid'?Object.fromEntries(['easy','normal','hard','impossible'].map(l=>[l,art['big-chest-'+l]])):{easy:b64(B+`bronze-${k}.webp`,'image/webp'),normal:b64(B+`silver-${k}.webp`,'image/webp'),hard:b64(B+`gold-${k}.webp`,'image/webp')},art,sfx:{},music:['','','','',''],engine:script(rd('engine.js'))+`\nself.onmessage = e => self.postMessage({ id: e.data.id, move: Dungeon.answer(e.data.quest, e.data.moves, e.data.level) });`,...o};
 const css=(rd('style.css')+'\n'+rd('tale.css')).replace(/url\(img\/([\w-]+)\.webp\)/g,(_,n)=>`url(${art[n]??''})`);
 const fonts=['Cinzel','Inter'].map(f=>`@font-face{font-family:${f};src:url(${b64('/root/work/draw/fonts/'+(f==='Cinzel'?'cinzel-latin-700-normal':'inter-latin-600-normal')+'.ttf','font/ttf')})}`).join('');
 const code=[`const HOST = ${JSON.stringify(HOST).replace(/</g,'\\u003c')};`,...['engine.js','dungeons.js','words.js','land.js','tales.js','tale.js','scenes.js','game.js'].map(f=>script(rd(f)))].join('\n')+(o.tail??'');
 return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${o.head??""}<style>${fonts}${css}</style></head><body>${BODY.replace('$NAME',name)}<script>${code}</script></body></html>`}

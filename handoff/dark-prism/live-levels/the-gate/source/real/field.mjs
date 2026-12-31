import {createRequire} from 'module';import fs from 'fs';const {Resvg}=createRequire('/root/draw/')('@resvg/resvg-js');
const F='/home/claude/prismchess/src/quests/frame/';const LAND=new Function(fs.readFileSync(F+'land.js','utf8')+';return LAND')();
const {DUNGEONS}=await import(F+'dungeons.js');const q=DUNGEONS.at(-1);
const [,,lvl='easy',open='0.67',out='field.png']=process.argv;const m=lvl==='easy'?q:{...q,...q.levels[lvl]};
let svg=LAND.field(m.map,m.rise.hold).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round" fill="none" ').replace('class="bars"',`transform="translate(0 ${-30*open})"`).replace('class="spill"',`opacity="${.12+open*.88}"`);let k=0;svg=svg.replace(/class="turn"/g,x=>k++<Math.round(open*m.rise.hold)?'class="on"':x).replace(/class="on"([^>]*)fill="#141927"/g,'$1fill="#ffd86b"');
fs.writeFileSync(out.replace('.png','.svg'),svg);fs.writeFileSync(out,new Resvg(svg,{fitTo:{mode:'width',value:760}}).render().asPng());

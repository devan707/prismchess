import {board,many,thinker,sitter,newbie} from './torch2.mjs';
const [label,map,js,pl,N]=process.argv[2].split('|');const o=JSON.parse(pl);const P={thinker,sitter,newbie};o.play=P[o.play??'newbie'];console.log(label.padEnd(26),many(board(map,JSON.parse(js)),{shield:1,width:5,...o},+N,3,75).replace(/unsafe.*tight\s+\S+ /,''));

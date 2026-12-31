import {D,Q,at,show,turn,sq,H} from './base.mjs';
let g=at(0);console.log(show(g,40));for(let i=0;i<3;i++)turn(g,D.moves(g).at(-1));console.log(show(g,40),D.over(g));
g=at(1,sq(41,3),sq(40,3));const m=D.moves(g).find(m=>D.dec(m).from===sq(41,3)&&D.dec(m).to===sq(40,2));console.log(m,D.dec(m));turn(g,m);console.log(show(g,28),D.lamp(g,1),D.part(g));turn(g,D.moves(g).at(-1));console.log(show(g,28));
g=at(3,sq(25,2),sq(24,4));turn(g,D.moves(g).at(-1));console.log(show(g,10,30),D.men(g));for(let i=0;i<9;i++)turn(g,D.moves(g).at(-1));console.log(show(g,10,30),D.over(g),D.men(g));
g=at(4,sq(5,2),sq(6,3));turn(g,D.moves(g).find(m=>D.dec(m).to===sq(5,3)));console.log(show(g,0,14),D.lamp(g,1),D.lamp(g,2),D.part(g));for(let i=0;i<14&&!D.over(g);i++){D.play(g,D.moves(g).at(-1));const t=[];D.hunt(D.clone(g),t);D.play(g,D.moves(g)[0]);console.log(D.lamp(g,1),JSON.stringify(t).slice(0,300),D.over(g))}console.log(show(g,0,14))

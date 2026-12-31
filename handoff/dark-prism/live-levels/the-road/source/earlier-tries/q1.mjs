export const base={map:[
 'TTDTTTTTT',
 '~~b~~~~~~',
 '~~b~~~~~~',
 '.....#...',
 '.#......#',
 '....#.ww.',
 '#.....Ss.',
 '...#.....',
 '.#....#..',
 '......#..',
 '#..AW...#'].map(l=>l.replaceAll('T',' ')),
 pack:14,gates:[[10,6],[9,0],[10,1],[8,8],[10,5]],come:t=>t>=2&&t%2===0?1:0,after:t=>t%3===0?1:0,
 guards:[{is:'s',walk:[[7,7],[7,5]]}],sight:2,gshield:1,daze:2,burst:2,stun:1,charge:5,beam:4};

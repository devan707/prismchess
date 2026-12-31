import { SNOWMAN, HORSE } from "./base";
import { initialStateFromDesign, applyMove, gameStatus } from "@/game/rules";
import { allLegalMoves } from "@/game/moves";
import { Thinker } from "@/game/ai/think";
const st=(dir:any,distance:number,rel=false):any=>({captures:true,direction:rel?{kind:"relative",rel:dir}:{kind:"absolute",dir},distance,jumps:true});
const L=(a:number)=>({kind:"move-or-capture",condition:"none",steps:[st("any-orth",a),st("any-perp",1,true)]});
const O=(a:number)=>({kind:"move-or-capture",condition:"none",steps:[st("any-orth",a)]});
const S:any={two:SNOWMAN,far:{...SNOWMAN,rangedCapture:{spec:{leaps:[{dr:-2,dc:0},{dr:-3,dc:0}]},timing:"replace"}},plain:{...SNOWMAN,rangedCapture:undefined}};
const H:any={fly:{...HORSE,options:[L(2),O(2)]},knight:{...HORSE,options:[L(2)]},wide:{...HORSE,options:[L(3)]},further:{...HORSE,options:[L(2),O(2),O(3)]}};
const all=[0,1,2,3,4,5,6,7].map(i=>i);
const N=[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]].map(([dr,dc])=>({dr,dc}));
const K8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]].map(([dr,dc])=>({dr,dc}));
const WILD:any={id:"u:wild-queen",name:"Krampus's Queen",glyph:"👑",emoji:true,movement:{slides:K8,leaps:N}};
function design(s:string,h:string,q:string):any{
 const cp=[S[s],H[h]]; if(q!=="normal")cp.push(WILD);
 const back=(c:string)=>["R","u:bell-horse","B",(q==="both"||(q==="wild"&&c==="b"))?"u:wild-queen":"Q","K","B","u:bell-horse","R"];
 const p:any[]=[];for(let c=0;c<8;c++)p.push({color:"w",pieceId:back("w")[c],r:0,c},{color:"w",pieceId:"u:snowman",r:1,c},{color:"b",pieceId:back("b")[c],r:7,c},{color:"b",pieceId:"u:snowman",r:6,c});
 return {rows:8,cols:8,placements:p,reserves:{w:{},b:{}},customPieces:cp};
}
const [,,shard,n,depth="3"]=process.argv;
const combos:string[][]=[];for(const q of["wild","both","normal"])for(const s of["two","far","plain"])for(const h of["fly","knight","wide","further"])combos.push([s,h,q]);
combos.forEach((k,i)=>{ if(i%4!==+shard)return;
 const [s,h,q]=k;const d=design(s,h,q);const T=new Thinker();const o:any={s,h,q,games:0,w:0,b:0,draw:0,cap:0,plies:0,shots:0,missed:0};const t=Date.now();
 for(let g=0;g<+n;g++){let x:any=initialStateFromDesign(d),p=0;for(;p<240;p++){const z:any=gameStatus(x);if(z.kind!=="playing"){if(z.kind==="checkmate"){x.turn==="w"?o.b++:o.w++}else o.draw++;break}
  const r=T.choose(x,{ms:3000,depth:+depth,exactRoot:true,random:p<4?0.5:0,wobble:25,openingSpread:0} as any);if(!r)break;if(r.move.kind==="archerShoot")o.shots++;x=applyMove(x,r.move)}
  if(p===240)o.cap++;o.games++;o.plies+=p}
 o.plies=Math.round(o.plies/o.games);o.shots=+(o.shots/o.games).toFixed(1);o.sec=Math.round((Date.now()-t)/1000);console.log(JSON.stringify(o));
});

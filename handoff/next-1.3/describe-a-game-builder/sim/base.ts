import type { Design, PieceDef } from "/home/claude/devan707/prismchess/src/game/types";
const step=(dir:any,distance:number,jumps:boolean,rel=false):any=>({captures:true,direction:rel?{kind:"relative",rel:dir}:{kind:"absolute",dir},distance,jumps});
export const SNOWMAN: PieceDef = {
  id:"u:snowman", name:"Snowman", glyph:"⛄", emoji:true, special:"pawn", facesForward:true,
  rangedCapture:{spec:{leaps:[{dr:-2,dc:0}]},timing:"replace"},
  look:{from:"library",id:"christmas/snowman"}, fx:{shot:"snowball"} as any,
  pointsOverride:1.5,
  description:"A pawn made of snow, with good aim. Walk up to one and you'll get a snowball in the face.",
};
export const HORSE: PieceDef = {
  id:"u:bell-horse", name:"Jingle Bell Horse", glyph:"🐴", emoji:true, facesForward:true,
  options:[
    {kind:"move-or-capture",condition:"none",steps:[step("any-orth",2,true),step("any-perp",1,true,true)]},
    {kind:"move-or-capture",condition:"none",steps:[step("any-orth",2,true)]},
  ],
  look:{from:"library",id:"christmas/bell-horse"}, fx:{move:"jingle"} as any,
  pointsOverride:4,
  description:"Santa's fastest helper. You'll hear it coming.",
};
export function design(opt:{snow?:boolean,fly?:boolean}={}): Design {
  const s=opt.snow===false?{...SNOWMAN,rangedCapture:undefined}:SNOWMAN;
  const h=opt.fly===false?{...HORSE,options:HORSE.options!.slice(0,1)}:HORSE;
  const back=["R",h.id,"B","Q","K","B",h.id,"R"]; const placements:Design["placements"]=[];
  for(let c=0;c<8;c++) placements.push({color:"w",pieceId:back[c],r:0,c},{color:"w",pieceId:s.id,r:1,c},{color:"b",pieceId:back[c],r:7,c},{color:"b",pieceId:s.id,r:6,c});
  return {rows:8,cols:8,placements,reserves:{w:{},b:{}},customPieces:[s,h],art:{set:"christmas",board:"snow"}} as Design;
}

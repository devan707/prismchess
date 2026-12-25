import type { Design, PieceDef } from "../../src/game/types";
const step=(dir:any,distance:number,jumps:boolean,rel=false):any=>({captures:true,direction:rel?{kind:"relative",rel:dir}:{kind:"absolute",dir},distance,jumps});
const SNOWMAN: PieceDef = {
  id:"u:snowman", name:"Snowman", glyph:"⛄", emoji:true, special:"pawn", facesForward:true,
  rangedCapture:{spec:{leaps:[{dr:-2,dc:0}]},timing:"replace"},
  look:{from:"library",id:"christmas/snowman"}, fx:{shot:"snowball"} as any,
  pointsOverride:1.5,
  description:"A pawn made of snow, with good aim. Walk up to one and you'll get a snowball in the face.",
};
const HORSE: PieceDef = {
  id:"u:bell-horse", name:"Jingle Bell Horse", glyph:"🐴", emoji:true, facesForward:true,
  options:[
    {kind:"move-or-capture",condition:"none",steps:[step("any-orth",2,true),step("any-perp",1,true,true)]},
    {kind:"move-or-capture",condition:"none",steps:[step("any-orth",2,true)]},
  ],
  look:{from:"library",id:"christmas/bell-horse"}, fx:{move:"jingle"} as any,
  pointsOverride:4,
  description:"Santa's fastest helper. You'll hear it coming.",
};
const BACK = ["R", HORSE.id, "B", "Q", "K", "B", HORSE.id, "R"];
/** The Knight Before Christmas, as it is saved among the shared games. */
export const GAME: Design = {
  rows: 8,
  cols: 8,
  placements: BACK.flatMap((pieceId, c) => [
    { color: "w" as const, pieceId, r: 0, c },
    { color: "w" as const, pieceId: SNOWMAN.id, r: 1, c },
    { color: "b" as const, pieceId: SNOWMAN.id, r: 6, c },
    { color: "b" as const, pieceId, r: 7, c },
  ]),
  reserves: { w: {}, b: {} },
  customPieces: [SNOWMAN, HORSE],
  art: {
    set: "christmas",
    board: "snow",
    // Named one by one, so they show whatever set a player likes best.
    looks: {
      K: { from: "library", id: "christmas/santa-and-krampus" },
      Q: { from: "library", id: "christmas/christmas-queen" },
      R: { from: "library", id: "christmas/christmas-tree" },
      B: { from: "library", id: "christmas/candy-cane" },
    },
  },
};

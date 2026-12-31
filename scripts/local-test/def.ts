import { firstGame, newFirstPiece, pieceDef } from "../../src/lib/first-piece";
const f={...newFirstPiece(),name:"Teapot",look:"weird/walking-teapot"}; const d=pieceDef(f as any);
await Bun.write("/tmp/def.sql",`update custom_pieces set def='${JSON.stringify(d).replace(/'/g,"''")}'`);
await Bun.write("/tmp/work.json",JSON.stringify({name:"My odd game",description:"",design:firstGame(f as any).design,unsaved:true}));

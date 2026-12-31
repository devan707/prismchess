// Drops, armour, kings, en passant, twins: one position each
import { applyMove, initialStateFromDesign } from "/home/claude/devan707/prismchess/src/game/rules";
import { legalMovesFrom, dropMoves } from "/home/claude/devan707/prismchess/src/game/moves";
import { build, line } from "/home/claude/devan707/prismchess/src/game/sentences";
const mk = (id: string, name: string, lines: any[], structure = false) => ({ id: `u:${id}`, name, glyph: "x", facesForward: true, ...build(lines, structure) }) as any;
const cs = [mk("wall","Wall",[line("block"),line("stand"),line("fall")],true), mk("knight","My knight",[line("own",{far:"L"})]), mk("treb","Trebuchet 2",[line("own",{far:"any"})]), mk("q","Q2",[line("own",{far:"any"})]), mk("arm","Armor",[line("own"),line("guard")])];
const st = (pl: any[], res: any = { w: {}, b: {} }, cols = 8) => initialStateFromDesign({ rows: 8, cols, placements: pl.map(([pieceId, color, r, c]: any) => ({ pieceId, color, r, c })), reserves: res, customPieces: cs } as any);
const kings = [["K","w",0,7],["K","b",7,7]];
let s = st(kings, { w: { X: 1, "u:wall": 1 }, b: {} });
console.log("drops X", dropMoves(s,"w").filter(m=>m.dropPieceId==="X").length, "own wall", dropMoves(s,"w").filter(m=>m.dropPieceId==="u:wall").length);
for (const v of ["J","X","u:wall","u:arm"]) for (const at of ["N","u:knight","Q","u:q","u:treb"]) {
  const jump = at==="N"||at==="u:knight"; const from = jump ? [6,4] : [6,3];
  s = st([...kings, [v,"w",4,3], ...(v==="J"?[["J","w",4,2]]:[]), [at,"b",...from]]); s = { ...s, turn: "b" };
  const x = legalMovesFrom(s,{r:from[0],c:from[1]}).some(m=>m.captured && m.to.r===4&&m.to.c===3); console.log(`${at} takes ${v} from the front:`, x);
}
// four in a row: two Juggernauts side by side
s = st([...kings, ["J","w",3,0],["J","w",3,1],["J","w",3,2],["J","w",3,3],["R","b",1,1]]); s = { ...s, turn: "b" };
const m = legalMovesFrom(s,{r:1,c:1}).find(m=>m.captured?.id==="J"); if (m) { const t = applyMove(s,m); console.log("row 3 after a Rook takes column 1 from behind:", t.board[3].map(p=>p?p.color+p.id:".").join(" ")); }
s = st([...kings, ["J","w",3,0],["J","w",3,1],["J","w",3,2],["J","w",3,3]]);
for (let c=0;c<4;c++) { const mm = legalMovesFrom(s,{r:3,c}).find(m=>m.kind==="juggCharge"); if (mm) { const t=applyMove(s,mm); console.log("tap column",c,"->",t.board[3].map(p=>p?p.color+p.id:".").join(" "),"|",t.board[4].map(p=>p?p.color+p.id:".").join(" ")); } }

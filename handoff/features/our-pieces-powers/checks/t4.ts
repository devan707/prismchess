import { applyMove, initialStateFromDesign } from "/home/claude/devan707/prismchess/src/game/rules";
import { legalMovesFrom, powerMovesFrom } from "/home/claude/devan707/prismchess/src/game/moves";
import { build, line } from "/home/claude/devan707/prismchess/src/game/sentences";
const mk = (id: string, name: string, lines: any[], structure = false) => ({ id: `u:${id}`, name, glyph: "x", facesForward: true, ...build(lines, structure) }) as any;
const cs = [mk("h","H2",[line("own"),line("again",{when:"after",next:"any",often:"1"})]), mk("sw","Swapper",[line("own"),line("team",{then:"swap",who:"",where:"anywhere",often:"1"})]), mk("nec","Nec",[line("own",{dir:"diag"}),line("place",{from:"lost",what:"",far:"next",often:"1"})]),
 mk("m","Mirror",[line("own",{far:"any",dir:"orth"}),line("team",{then:"mirror",who:"self"})]), mk("p","P2",[line("own",{does:"move",dir:"fwd"}),line("own",{does:"move",far:"2",dir:"fwd",when:"first"}),line("own",{does:"take",dir:"fdiag"})])];
const st = (pl: any[], cols = 8) => initialStateFromDesign({ rows: 8, cols, placements: pl.map(([pieceId, color, r, c]: any) => ({ pieceId, color, r, c })), reserves: { w: {}, b: {} }, customPieces: cs } as any);
const kings = [["K","w",0,7],["K","b",7,7]];
const turns = (s: any, at: any, d = 0): string[] => legalMovesFrom(s, at).flatMap((m: any) => { const t = applyMove(s, m); return t.pendingHand && d < 2 ? turns(t, t.pendingHand, d + 1) : [t.board.map((r: any) => r.map((p: any) => p ? p.color + p.id.replace("u:h","H") : ".").join(" ")).join("/")]; });
for (const extra of [[], [["P","b",4,3]], [["P","b",4,3],["P","b",5,3]], [["P","b",4,3],["N","b",4,4],["R","b",3,0]]] as any) {
  const a = new Set(turns(st([...kings, ["H","w",3,3], ...extra]), { r: 3, c: 3 })), b = new Set(turns(st([...kings, ["u:h","w",3,3], ...extra]), { r: 3, c: 3 }));
  console.log("Hand", a.size, "own", b.size, "only ours", [...a].filter(x => !b.has(x)).length, "only theirs", [...b].filter(x => !a.has(x)).length, [...a].filter(x => !b.has(x)).slice(0,1));
}
console.log("Swapper can swap with its King:", powerMovesFrom(st([...kings, ["u:sw","w",3,3]]), { r: 3, c: 3 }).some((m: any) => m.to.c === 7), "Portal:", legalMovesFrom(st([...kings, ["T","w",3,3]]), { r: 3, c: 3 }).length);
// an enemy fell beside it: does the necromancer or a player's piece bring it over?
for (const id of ["M","u:nec"]) { let s = st([...kings, [id,"w",3,3], ["R","w",4,0], ["B","b",4,4]]); s = applyMove(s, legalMovesFrom(s, { r: 4, c: 0 }).find((m: any) => m.captured)!); s = applyMove(s, legalMovesFrom(s, { r: 7, c: 7 })[0]); const back = legalMovesFrom(s, { r: 4, c: 4 }).find((m: any) => m.to.c === 0); s = applyMove(s, back!); s = applyMove(s, legalMovesFrom(s, s.board.flatMap((r: any, i: number) => r.map((p: any, c: number) => p?.id === "K" && p.color === "b" ? { r: i, c } : null)).find(Boolean) as any)[0]);
  console.log(id, "raises:", [...legalMovesFrom(s, { r: 3, c: 3 })].filter((m: any) => m.resurrectPieceId).map((m: any) => m.resurrectPieceId + "@" + m.to.r + m.to.c)); }
// twins
for (const id of ["V","u:m"]) { const s = st([...kings, [id,"w",2,1],[id,"w",2,6],["P","b",5,6]]); const m = legalMovesFrom(s, { r: 2, c: 1 }).find((m: any) => m.to.r === 5 && m.to.c === 1); const t = m && applyMove(s, m); console.log(id, "up 3 with an enemy in the twin's way:", !!m, t && t.board[5].map((p: any) => p ? p.color + p.id : ".").join(" "), t && t.board[2].map((p: any) => p ? p.color + p.id : ".").join(" "));
 let q: any = st([...kings, [id,"w",2,1],[id,"w",2,6],["R","b",5,6]]); q = { ...q, turn: "b" }; q = applyMove(q, legalMovesFrom(q, { r: 5, c: 6 }).find((m: any) => m.captured)!); console.log("  one taken, row now:", q.board[2].map((p: any) => p ? p.color + p.id : ".").join(" ")); }
// in passing
for (const id of ["P","u:p"]) { let s: any = st([...kings, [id,"w",4,3],["P","b",6,4]]); s = { ...s, turn: "b" }; s = applyMove(s, legalMovesFrom(s, { r: 6, c: 4 }).find((m: any) => m.kind === "double")!); console.log(id, "in passing:", legalMovesFrom(s, { r: 4, c: 3 }).some((m: any) => m.kind === "ep")); }

import { applyMove, initialStateFromDesign } from "/home/claude/devan707/prismchess/src/game/rules";
import { legalMovesFrom } from "/home/claude/devan707/prismchess/src/game/moves";
import { problemWith, line } from "/home/claude/devan707/prismchess/src/game/sentences";
import { pathLine } from "/home/claude/devan707/prismchess/src/game/spell-extras";
const st = (pl: any[]) => initialStateFromDesign({ rows: 12, cols: 12, placements: pl.map(([pieceId, color, r, c]: any) => ({ pieceId, color, r, c })), reserves: { w: {}, b: {} }, customPieces: [] } as any);
const row = (s: any, r: number) => s.board[r].map((p: any) => p ? p.color + p.id : ".").join(" ");
// Can it really come up? Two Juggernauts of the 12 by 12 game walk toward each other with their own moves
let s: any = st([["K","w",0,6],["K","b",11,6],["P","b",9,0],["J","w",0,0],["J","w",0,1],["J","w",0,10],["J","w",0,11]]);
const pass = () => { const k = s.board.flatMap((r: any, i: number) => r.map((p: any, c: number) => p?.id === "K" && p.color === "b" ? { r: i, c } : null)).find(Boolean); s = applyMove(s, legalMovesFrom(s, k)[0]); };
const go = (c: number, r: number, f: (m: any) => boolean) => { const m = legalMovesFrom(s, { r, c }).find(f); if (!m) throw new Error(`no ${r},${c}`); s = applyMove(s, m); pass(); };
go(0, 0, (m) => m.kind === "juggCharge" && m.to.r === 3); go(10, 0, (m) => m.kind === "juggCharge" && m.to.r === 3);
for (let c = 0; c < 4; c++) go(c, 3, (m) => m.kind === "juggShift" && m.to.c === c + 1);
for (let c = 10; c > 6; c--) go(c, 3, (m) => m.kind === "juggShift" && m.to.c === c - 1);
console.log("walked there:", row(s, 3));
const m = legalMovesFrom(s, { r: 3, c: 5 }).find((m: any) => m.kind === "juggCharge" && m.to.r === 5); const t = applyMove(s, m!);
console.log("charge from the inner half: row 3:", row(t, 3), "| row 5:", row(t, 5));
// quest pieces
const P = (does: string, a: any, b: any) => { const l: any = pathLine({ does, when: "any", between: "block" }, [{ dir: "all", far: 1 }, { dir: "on", far: 1 }, { dir: "on", far: 1 }]); l.steps[1].direction = { kind: "relative", rel: a }; l.steps[2].direction = { kind: "relative", rel: b }; return l; };
const nine = [["same","any-half"],["same","any-perp"],["any-half","same"],["any-half","any-half"],["any-half","any-perp"],["any-perp","same"],["any-perp","any-half"],["perp-cw","perp-ccw"],["perp-ccw","perp-cw"]];
console.log({ skeleton: problemWith([line("own",{does:"move",dir:"orth"}),line("own",{does:"take",dir:"diag"})],false), crossbow: problemWith([line("own",{does:"move",dir:"diag"}),line("attack",{dir:"orth",far:"2-3",over:"no"})],false), dragon3: problemWith([line("own",{does:"take"}),line("magic",{does:"port",far:"near",often:"1"}),line("attack",{dir:"all",far:"2-2",over:"no"})],false), raidAssassin: problemWith([line("own",{does:"move"}),...nine.map(([a,b])=>P("take",a,b))],false), ways: 1+nine.length });
// One rule for the front: ahead of it (dot > 0). Same as the Juggernaut's row rule, and as the Warrior's three sides?
const DR=[-1,-1,0,1,1,1,0,-1],DC=[0,1,1,1,0,-1,-1,-1]; let same=true; for(let f=0;f<8;f++)for(let d=0;d<8;d++){const x=(d-f+8)%8,w=x<=1||x===7,dot=DR[f]*DR[d]+DC[f]*DC[d]>0; if(w!==dot)same=false;} console.log("front rule equals the Warrior's three sides, all 8 ways:", same);

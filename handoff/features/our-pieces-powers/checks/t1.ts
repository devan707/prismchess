import { PIECE_LIBRARY } from "/home/claude/devan707/prismchess/src/game/pieces";
import { applyMove, initialStateFromDesign } from "/home/claude/devan707/prismchess/src/game/rules";
import { legalMovesFrom } from "/home/claude/devan707/prismchess/src/game/moves";
import { build, line, problemWith, plainLine, type Line } from "/home/claude/devan707/prismchess/src/game/sentences";
import { pathLine } from "/home/claude/devan707/prismchess/src/game/spell-extras";
import type { Piece, PieceDef, GameState } from "/home/claude/devan707/prismchess/src/game/types";

const mk = (id: string, name: string, lines: Line[], structure = false): PieceDef => {
  const p = problemWith(lines, structure); if (p) console.log("PROBLEM", name, p);
  return { id: `u:${id}`, name, glyph: "x", facesForward: true, ...build(lines, structure) } as PieceDef;
};
const P = (does: string, between: string, steps: any[], again?: string) => pathLine({ does, when: "any", between, again }, steps)!;
const rel=(a:any,b:any)=>{const l:any=P("both","block",[{dir:"all",far:1},{dir:"on",far:1},{dir:"on",far:1}]);l.steps[1].direction={kind:"relative",rel:a};l.steps[2].direction={kind:"relative",rel:b};return l as Line;};
const assassin: Line[] = [...[["on","half"],["on","turn"],["half","on"],["half","half"],["half","turn"],["turn","on"],["turn","half"]]
  .map(([a,b]) => P("both","block",[{dir:"all",far:1},{dir:a,far:1},{dir:b,far:1}])),rel("perp-cw","perp-ccw"),rel("perp-ccw","perp-cw")];
const tries: Record<string, PieceDef> = {
  K: mk("k","k",[line("own")]), Q: mk("q","q",[line("own",{far:"any"})]), R: mk("r","r",[line("own",{far:"any",dir:"orth"})]),
  B: mk("b","b",[line("own",{far:"any",dir:"diag"})]), N: mk("n","n",[line("own",{far:"L"})]),
  P: mk("p","p",[line("own",{does:"move",dir:"fwd"}),line("own",{does:"move",far:"2",dir:"fwd",when:"first"}),line("own",{does:"take",dir:"fdiag"}),line("change",{when:"end",into:"Q,R,B,N"})]),
  H: mk("h","h",[line("own"),line("again",{when:"after",next:"any",often:"1"})]),
  A: mk("a","a",[line("own"),line("own",{does:"move",far:"x2",dir:"orth",jump:"yes"}),line("attack",{dir:"diag",far:"2-3"})]),
  D: mk("d","d",[line("own",{does:"take"}),line("magic",{does:"port",far:"anywhere",often:"1"}),line("attack",{dir:"all",far:"2-2",over:"no"})]),
  X: mk("x","x",[line("block"),line("stand"),line("fall")],true),
  T: mk("t","t",[line("carry"),line("stand",{from:"on"}),line("fall",{how:"any"})],true),
  M: mk("m","m",[line("own",{dir:"diag"}),line("place",{from:"lost",what:"",far:"next",often:"1"})]),
  S: mk("s","s",[line("own",{does:"move",dir:"fwd"}),line("own",{does:"move",far:"2",dir:"fwd",when:"first"}),line("own",{does:"take",dir:"fdiag"}),line("change"),line("change",{when:"end",into:"Q,R,B,N"})]),
  J: mk("j","j",[line("own",{far:"5",dir:"fwd"}),line("own",{dir:"side"}),line("guard")]),
  Z: mk("z","z",assassin),
  W: mk("w","w",[line("own",{far:"any",dir:"diag"}), { ...P("both","jump",[{dir:"orth",far:1},{dir:"on",far:1}],"yes") }]),
  Y: mk("y","y",[line("flip"),line("stand",{from:"on"})],true),
  E: mk("e","e",[line("own",{far:"L"}),line("team",{then:"mirror",who:"self"})]),
  V: mk("v","v",[line("own",{far:"any",dir:"orth"}),line("team",{then:"mirror",who:"self"})]),
};
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const others = ["Q","R","B","N","P","A","D","X","W","M","H","Z","J2","Y","T"];
function boardFor(id: string, me: string, plain: boolean): { pl: any[]; from: { r: number; c: number } } {
  const used = new Set<string>(), pl: any[] = [], put = (pieceId: string, color: string, r: number, c: number) => { const k = `${r},${c}`; if (used.has(k)) return false; used.add(k); pl.push({ pieceId, color, r, c }); return true; };
  const from = { r: id==="P"||id==="S" ? (rnd()<.5?1:6) : 1 + Math.floor(rnd() * 5), c: Math.floor(rnd() * 8) };
  put(me, "w", from.r, from.c);
  if (id === "E" || id === "V") put(me, "w", from.r, 7 - from.c);
  put("K","w",0,Math.floor(rnd()*8)); put("K","b",7,Math.floor(rnd()*8));
  for (let i = 0; i < 9; i++) { const p = pick(plain ? ["Q","R","B","N","P"] : others.filter((x) => x !== "J2")), color = pick(["w","b"]); put(p, color, 1 + Math.floor(rnd() * 6), Math.floor(rnd() * 8)); }
  return { pl, from };
}
const design = (pl: any[]) => ({ rows: 8, cols: 8, placements: pl, reserves: { w: {}, b: {} }, customPieces: Object.values(tries) }) as any;
// The board after, with our id and theirs read as the same
const show = (s: GameState, me: string) => s.board.map((row) => row.map((p) => !p ? "." : `${p.color}${p.id.replace("u:","").toUpperCase() === me.replace("u:","").toUpperCase() ? "ME" : p.id}`).join(" ")).join("/");
for (const [id, def] of Object.entries(tries)) for (const plain of [true, false]) {
  let same = 0, n = 0; const more = new Map<string, number>(), less = new Map<string, number>(); let ex = "";
  for (let i = 0; i < 400; i++) {
    const save = seed, a = boardFor(id, id, plain); seed = save; const b = boardFor(id, def.id, plain);
    let A: GameState, B: GameState; try { A = initialStateFromDesign(design(a.pl)); B = initialStateFromDesign(design(b.pl)); } catch (e) { continue; }
    if (def.abilities) B = { ...B, board: B.board.map((r) => r.map((p) => p && p.id === def.id ? ({ id: p.id, color: p.color } as Piece) : p)) };
    const res = (s: GameState, me: string) => { const o = new Map<string, any>(); const go=(q:GameState,at:any,first:any,d:number)=>{ for (const m of legalMovesFrom(q, at)) { const t = applyMove(q, m); if (t.pendingHand && d<2) go(t,t.pendingHand,first??m,d+1); else o.set(show(t, me), first??m); } }; go(s,a.from,null,0); return o; };
    const ra = res(A, id), rb = res(B, def.id); n++;
    let ok = true;
    for (const [k, m] of ra) if (!rb.has(k)) { ok = false; const w = `${m.kind ?? "go"}${m.captured ? "x" + m.captured.id : ""}`; less.set(w, (less.get(w) ?? 0) + 1); }
    for (const [k, m] of rb) if (!ra.has(k)) { ok = false; const w = `${m.kind ?? "go"}${m.captured ? "x" + m.captured.id : ""}`; more.set(w, (more.get(w) ?? 0) + 1); }
    if (ok) same++;
  }
  const top = (m: Map<string, number>) => [...m].sort((x, y) => y[1] - x[1]).slice(0, 7).map(([k, v]) => `${k}:${v}`).join(" ");
  console.log(`${id} ${PIECE_LIBRARY[id].name} ${plain ? "chess pieces" : "all pieces"}: same on ${same}/${n}`, same < n ? `| only ours: ${top(less)} | only theirs: ${top(more)}` : "");
}

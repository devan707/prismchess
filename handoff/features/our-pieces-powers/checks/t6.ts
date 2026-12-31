import { applyMove, initialStateFromDesign } from "/home/claude/devan707/prismchess/src/game/rules";
import { legalMovesFrom } from "/home/claude/devan707/prismchess/src/game/moves";
import { build, line } from "/home/claude/devan707/prismchess/src/game/sentences";
const H2 = { id: "u:h", name: "H2", glyph: "x", facesForward: true, ...build([line("own"), line("again", { when: "after", next: "any", often: "1" })], false) } as any;
let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
let same = 0, n = 0, ours = 0, theirs = 0;
for (let i = 0; i < 300; i++) {
  const at = { r: 2 + Math.floor(rnd() * 3), c: 1 + Math.floor(rnd() * 6) }, used = new Set([`${at.r},${at.c}`, "7,7"]), pl: any[] = [];
  for (let k = 0; k < 7; k++) { const r = 1 + Math.floor(rnd() * 6), c = Math.floor(rnd() * 8); if (used.has(`${r},${c}`)) continue; used.add(`${r},${c}`); pl.push([["R","B","N","P"][Math.floor(rnd() * 4)], rnd() < .5 ? "w" : "b", r, c]); }
  const run = (id: string) => { const s: any = initialStateFromDesign({ rows: 8, cols: 8, placements: [[id,"w",at.r,at.c],["K","b",7,7],...pl].map(([pieceId,color,r,c]: any) => ({ pieceId, color, r, c })), reserves: { w: {}, b: {} }, customPieces: [H2], rules: { royals: id === "G" ? ["G","K"] : ["u:h","K"] } } as any);
    const out = new Set<string>(); const go = (q: any, a: any, d: number) => { for (const m of legalMovesFrom(q, a)) { const t: any = applyMove(q, m); if (t.pendingHand && d < 2) go(t, t.pendingHand, d + 1); else out.add(t.board.map((r: any) => r.map((p: any) => p ? p.color + p.id.replace("u:h","G") : ".").join("")).join("/")); } }; go(s, at, 0); return out; };
  const a = run("G"), b = run("u:h"); n++; const x = [...a].filter((k) => !b.has(k)).length, y = [...b].filter((k) => !a.has(k)).length; ours += x; theirs += y; if (!x && !y) same++;
}
console.log(`Regent and a player's own two-step king: same on ${same}/${n}, only ours ${ours}, only theirs ${theirs}`);

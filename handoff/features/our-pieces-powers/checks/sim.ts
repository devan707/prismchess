// How a two-square piece fares on an 8 by 8 board: real middlegames from random play, then one big piece put where a rook's worth of room is
import { applyMove, initialStateFromDesign } from "/home/claude/devan707/prismchess/src/game/rules";
import { allLegalMoves } from "/home/claude/devan707/prismchess/src/game/moves";
import { buildDefaultDesign } from "/home/claude/devan707/prismchess/src/game/design";
let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const D = [[1,0],[0,1],[-1,0],[0,-1]]; const tally: any = {};
const add = (k: string, n: number, stuck: boolean) => { const t = tally[k] ??= { boards: 0, moves: 0, stuck: 0 }; t.boards++; t.moves += n; if (stuck) t.stuck++; };
const until = Date.now() + 25000; let games = 0;
while (Date.now() < until && games < 400) { games++;
  let s: any = initialStateFromDesign(buildDefaultDesign(8, 8, "classic"));
  for (let p = 0; p < 24; p++) { const l = allLegalMoves(s); if (!l.length) break; const caps = l.filter((m: any) => m.captured); s = applyMove(s, caps.length && rnd() < 0.4 ? pick(caps) : pick(l)); }
  const b = s.board, inb = (r: number, c: number) => r >= 0 && c >= 0 && r < 8 && c < 8;
  const ok = (r: number, c: number, self: string[]) => inb(r, c) && (!b[r][c] || b[r][c].color === "b" || self.includes(`${r},${c}`)), free = (r: number, c: number) => inb(r, c) && !b[r][c];
  for (let t = 0; t < 10; t++) { const r = Math.floor(rnd() * 8), c = Math.floor(rnd() * 8), f = Math.floor(rnd() * 4), [dr, dc] = D[f];
    if (free(r, c) && free(r - dr, c - dc)) { const B = [r - dr, c - dc], self = [`${r},${c}`, `${B[0]},${B[1]}`]; // in line: front on r,c, back behind it
      let fol = 0; for (let k = 0; k < 4; k++) { const [a, z] = D[k], from = k === (f + 2) % 4 ? B : [r, c]; for (let n = 1; n <= 3; n++) { const q = [from[0] + a * n, from[1] + z * n]; if (!ok(q[0], q[1], [])) break; fol++; if (b[q[0]][q[1]]) break; } }
      add("in line, back follows the front, up to 3", fol, fol === 0);
      let fwd = 0; for (let n = 1; n <= 3; n++) { const q = [r + dr * n, c + dc * n]; if (!ok(q[0], q[1], [])) break; fwd++; if (b[q[0]][q[1]]) break; }
      let sw = 0; for (const k of [(f + 1) % 4, (f + 3) % 4]) if (free(B[0] + D[k][0], B[1] + D[k][1])) sw++;
      add("in line, only straight ahead up to 3, may swing", fwd + sw + 1, fwd + sw === 0); add("  room to swing a quarter", sw, sw === 0);
      add("  same, never turns", fwd, fwd === 0); }
    if (free(r, c) && free(r, c + 1)) { let n = 0; for (let k = 1; k <= 3; k++) { if (!ok(r + k, c, []) || !ok(r + k, c + 1, [])) break; n++; if (b[r + k][c] || b[r + k][c + 1]) break; } for (const q of [c - 1, c + 2]) if (ok(r, q, [])) n++; add("side by side like the Juggernaut, up to 3 ahead, 1 sideways", n, n === 0); }
  } }
for (const [k, t] of Object.entries(tally) as any) console.log(k, `| ${t.boards} spots | ${(t.moves / t.boards).toFixed(1)} moves | none on ${(100 * t.stuck / t.boards).toFixed(0)}%`);

// The same middlegames, for four squares in a square
import { applyMove, initialStateFromDesign } from "/home/claude/devan707/prismchess/src/game/rules";
import { allLegalMoves } from "/home/claude/devan707/prismchess/src/game/moves";
import { buildDefaultDesign } from "/home/claude/devan707/prismchess/src/game/design";
let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const tally: any = {}; const add = (k: string, n: number) => { const t = (tally[k] ??= { b: 0, m: 0, s: 0 }); t.b++; t.m += n; if (!n) t.s++; };
const S = [[1,0],[0,1],[-1,0],[0,-1]], A = [...S,[1,1],[1,-1],[-1,1],[-1,-1]], KN = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const until = Date.now() + 14000; let games = 0, room = 0, all = 0;
for (const size of [8, 10]) { const end = Date.now() + 14000; games = 0;
while (Date.now() < end && games < 250) { games++;
  let s: any = initialStateFromDesign(buildDefaultDesign(size, size, "classic"));
  for (let p = 0; p < 24; p++) { const l = allLegalMoves(s); if (!l.length) break; const caps = l.filter((m: any) => m.captured); s = applyMove(s, caps.length && rnd() < 0.4 ? pick(caps) : pick(l)); }
  const b = s.board, N = size, cells = (r: number, c: number) => [[r,c],[r,c+1],[r+1,c],[r+1,c+1]];
  for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) { all++;
    if (!cells(r, c).every(([a, z]) => !b[a][z])) continue; room++;
    const self = cells(r, c).map(String);
    const land = (a: number, z: number) => a < 0 || z < 0 || a > N - 2 || z > N - 2 ? 0 : cells(a, z).some((q) => b[q[0]][q[1]]?.color === "w") ? 0 : cells(a, z).some((q) => b[q[0]][q[1]] && !self.includes(String(q))) ? 2 : 1;
    const slide = (ds: number[][], far: number) => { let n = 0; for (const [x, y] of ds) for (let k = 1; k <= far; k++) { const t = land(r + x * k, c + y * k); if (!t) break; n++; if (t === 2) break; } return n; };
    add(`${N}x${N} one step any way (king)`, slide(A, 1)); add(`${N}x${N} straight up to 3`, slide(S, 3)); add(`${N}x${N} only ahead up to 3`, slide([S[0]], 3)); add(`${N}x${N} knight's jump`, KN.filter(([x, y]) => land(r + x, c + y)).length); }
} }
for (const [k, t] of Object.entries(tally) as any) console.log(k, `| ${t.b} spots | ${(t.m / t.b).toFixed(1)} moves | none on ${(100 * t.s / t.b).toFixed(0)}%`);

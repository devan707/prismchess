import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import rooms from "@/quests/castle/rooms.js";
import throne from "@/quests/castle/throne.js";

type Move = { p: number; to: number; hit: number; k: number; d: number };
type Step = { mid: number; stay: Move; next: Map<number, Move>; hit: boolean };
const lib = { exports: {} as { oneByOne: (moves: Move[], s: number, near: (s: number, d: number) => number, where: (m: Move) => number) => Map<number, Step> } };
new Function("module", readFileSync("public/castle/both.js", "utf8"))(lib);
const at = (r: number, c: number) => r * 11 + c;

for (const level of ["easy", "medium", "hard"]) {
  test(`castle Warrior retains a second step after taking a hound on ${level}`, () => {
    const C = rooms(); C.room(2, level); const g = C.start();
    g[0] = at(6, 4); g.fill(0, C.E); g.set([C.HOUND, at(6, 5), 0, 0, 0, 0], C.E);
    const steps = lib.exports.oneByOne(C.moves(g).filter((m: Move) => m.p === 0 && !m.k), g[0], (s, d) => C.R.near[s][d], m => C.place(g, m.hit));
    const first = steps.get(at(6, 5)); expect(first?.hit).toBe(true);
    const m = first?.next.get(at(6, 6)); expect(m).toMatchObject({ to: at(6, 6), hit: 0, d: 2 });
    const told: unknown[] = []; C.play(g, m, told);
    expect(g[0]).toBe(at(6, 6)); expect(g[C.FACE]).toBe(2); expect(g[C.TURN]).toBe(1);
    expect(C.what(g, 0)).toBe(C.NOBODY);
    expect(told.filter((t: any) => t[0] === "hit")).toHaveLength(1);
  });
  test(`castle Warrior can step after striking a doorkeeper without walking through him on ${level}`, () => {
    const C = rooms(); C.room(3, level); const g = C.start(); g[0] = at(5, 4); g.fill(0, C.E);
    g.set([C.KEEPER, at(5, 5), 0, 2, 0, 0], C.E);
    const steps = lib.exports.oneByOne(C.moves(g).filter((m: Move) => m.p === 0 && !m.k), g[0], (s, d) => C.R.near[s][d], m => C.place(g, m.hit));
    const first = steps.get(at(5, 5)); expect(first?.mid).toBe(at(5, 4));
    expect(first?.next.has(at(5, 5))).toBe(false);
    expect(first?.next.get(at(5, 3))).toMatchObject({ hit: 0, to: at(5, 3), d: 6 });
    C.play(g, first?.next.get(at(5, 3))); expect(g[0]).toBe(at(5, 3)); expect(C.down(g, 0)).toBeGreaterThan(0);
  });
  for (const stage of [1, 2]) test(`Sword of Light preserves attack then movement in stage ${stage} on ${level}`, () => {
    const C = throne(); C.level(level, stage); const g = C.start();
    g.pos.fill(-1); g.at.fill(-1); g.pos[0] = at(6, 4); g.pos[1] = at(10, 7); g.pos[2] = at(10, 3); g.pos[5] = at(6, 5);
    g.pos.forEach((s: number, p: number) => { if (s >= 0) g.at[s] = p; });
    const near = (s: number, d: number) => { const r = Math.floor(s / 11) + [-1,-1,0,1,1,1,0,-1][d]!, c = s % 11 + [0,1,1,1,0,-1,-1,-1][d]!; return r < 0 || c < 0 || r >= 13 || c >= 11 ? -1 : at(r,c); };
    const steps = lib.exports.oneByOne(C.moves(g).filter((m: Move) => m.p === 0 && !m.k), g.pos[0], near, m => g.pos[m.hit]);
    const first = steps.get(at(6, 5)); expect(first?.hit).toBe(true); expect(first?.mid).toBe(at(6, 4));
    const m = first?.next.get(at(6, 3)); expect(m).toMatchObject({ hit: 5, to: at(6, 3), d: 6 });
    C.play(g, m); expect(g.pos[0]).toBe(at(6, 3)); expect(g.face).toBe(6); expect(g.turn).toBe(1); expect(g.stun[5]).toBeGreaterThan(0); expect(C.col(g.pos[5])).toBeGreaterThan(5);
  });
}

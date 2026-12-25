// Run with: bun test tests
import { describe, expect, test } from "bun:test";
import { SOUNDS } from "../src/audio/sounds";
import { CAPTURE_CHOICES, captureFx, FX, SHOT_CHOICES, shotFx, soundsFor } from "../src/fx/catalog";
import { planMove, settled, soundsOf, type Cue } from "../src/fx/plan";
import type { AttackFx } from "../src/fx/types";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves, legalMovesFrom } from "../src/game/moves";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { Color, GameState, PieceDef, Square } from "../src/game/types";

type Put = [id: string, color: Color, r: number, c: number];
const setup = (rows: number, cols: number, put: Put[], customPieces: PieceDef[] = []) =>
  initialStateFromDesign({
    rows,
    cols,
    placements: put.map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })),
    reserves: { w: {}, b: {} },
    customPieces,
  });
const KINGS: Put[] = [
  ["K", "w", 0, 7],
  ["K", "b", 7, 7],
];
const go = (s: GameState, from: Square, to: Square) => {
  const move = legalMovesFrom(s, from).find((m) => m.to.r === to.r && m.to.c === to.c);
  if (!move) throw new Error("not a legal move");
  const next = applyMove(s, move);
  return { next, plan: planMove(s, next)! };
};
const sheets = (cues: Cue[]) => cues.map((c) => (c.t === "ghost" ? "ghost" : c.sheet));
const shooter = (fx?: PieceDef["fx"], id = "u:test"): PieceDef => ({
  id,
  name: "Shooter",
  glyph: "S",
  options: [
    {
      steps: [
        {
          direction: { kind: "absolute", dir: "any-orth" },
          distance: "unlimited",
          jumps: false,
          captures: true,
        },
      ],
      kind: "move-or-capture",
      condition: "none",
    },
  ],
  rangedCapture: { spec: { leaps: [{ dr: 3, dc: 3 }] }, timing: "replace" },
  fx,
});

describe("which animation", () => {
  test("a ranged attack with no pick is a glowing arrow, and a plain capture just slides", () => {
    expect(shotFx(shooter())).toBe("arrow");
    expect(captureFx(shooter())).toBe("none");
  });
  test("a made-up or misplaced pick falls back to the usual one", () => {
    expect(shotFx(shooter({ shot: "toString" as AttackFx }))).toBe("arrow");
    expect(captureFx(shooter({ capture: "arrow" }))).toBe("none");
  });
  test("built-in pieces have their own", () => {
    expect(shotFx({ id: "D", special: "dragon" })).toBe("fire");
    expect(captureFx({ id: "W", special: "wizard" })).toBe("burst");
    expect(shotFx({ id: "u:4yazww" })).toBe("boulder");
  });
});

describe("a shot", () => {
  const s = setup(8, 8, [...KINGS, ["u:test", "w", 1, 1], ["N", "b", 4, 4]], [shooter()]);
  const { next, plan } = go(s, { r: 1, c: 1 }, { r: 4, c: 4 });
  test("flies from shooter to target, and the target stays until it lands", () => {
    expect(sheets(plan.cues)).toEqual(["ghost", "arrow", "hit-star"]);
    const [ghost, fly] = plan.cues as [Cue & { t: "ghost" }, Cue & { t: "fly" }];
    expect(fly.from).toEqual({ r: 1, c: 1 });
    // The arrow stops when its tip, not its middle, reaches the target.
    expect(Math.hypot(4 - fly.to.r, 4 - fly.to.c)).toBeCloseTo(0.5);
    expect(fly.to.r).toBeCloseTo(fly.to.c);
    expect(ghost.at).toEqual({ r: 4, c: 4 });
    expect(ghost.piece).toEqual({ id: "N", color: "b" });
    expect(ghost.ms).toBeGreaterThanOrEqual(fly.ms);
  });
  test("the shooter doesn't move", () => expect(plan.motion).toEqual({}));
  test("plays once: not for the same position, an undo, a new game or a gap", () => {
    expect(planMove(next, { ...next })).toBeNull();
    expect(planMove(next, s)).toBeNull();
    expect(planMove(s, setup(8, 8, KINGS))).toBeNull();
    const later = applyMove(next, allLegalMoves(next)[0]);
    expect(planMove(s, later)).toBeNull();
  });
});

describe("a capture by moving", () => {
  const take = (capture?: AttackFx) => {
    const s = setup(
      8,
      8,
      [...KINGS, ["u:test", "w", 1, 1], ["N", "b", 1, 5]],
      [shooter({ capture })],
    );
    return go(s, { r: 1, c: 1 }, { r: 1, c: 5 }).plan;
  };
  test("no pick: the usual slide, and the piece stands there until it is reached", () => {
    const plan = take();
    const { ms } = plan.motion["1,5"];
    expect(plan.motion).toEqual({
      "1,5": { kind: "slide", from: { r: 1, c: 1 }, delay: 0, ms },
    });
    const [heard] = plan.sounds;
    expect(plan.sounds).toEqual([{ name: "capture", delay: heard.delay }]);
    expect(sheets(plan.cues)).toEqual(["ghost"]);
    expect(plan.ms).toBeLessThan(heard.delay);
    expect(heard.delay).toBeLessThan(ms);
    expect(settled(plan)).toBe(ms);
  });
  test("lightning strikes first, then the piece moves in", () => {
    const plan = take("lightning");
    expect(sheets(plan.cues)).toEqual(["ghost", "lightning"]);
    expect(plan.motion["1,5"]).toMatchObject({ kind: "slide", delay: 150 });
  });
  test("chomp: the piece leaps in and lands as the jaws shut", () => {
    const plan = take("chomp");
    const ghost = plan.cues.find((c) => c.t === "ghost")!;
    const m = plan.motion["1,5"];
    expect(m.kind).toBe("leap");
    expect(m.delay + m.ms).toBe(ghost.ms);
  });
  test("every choice ends within a second and a half", () => {
    for (const id of CAPTURE_CHOICES) expect(take(id).ms).toBeLessThan(1500);
  });
});

test("every shot ends within a second and a half, even across the board", () => {
  for (const shot of SHOT_CHOICES) {
    const def = {
      ...shooter({ shot }),
      rangedCapture: { spec: { leaps: [{ dr: 0, dc: 10 }] }, timing: "replace" as const },
    };
    const s = setup(
      12,
      12,
      [
        ["K", "w", 0, 7],
        ["K", "b", 11, 7],
        ["u:test", "w", 5, 0],
        ["N", "b", 5, 10],
      ],
      [def],
    );
    expect(go(s, { r: 5, c: 0 }, { r: 5, c: 10 }).plan.ms, FX[shot].name).toBeLessThan(1700);
  }
});

test("a Juggernaut's charge knocks pieces over as it reaches them", () => {
  const s = setup(8, 8, [
    ...KINGS,
    ["J", "w", 0, 2],
    ["J", "w", 0, 3],
    ["P", "b", 2, 2],
    ["P", "b", 4, 3],
  ]);
  const { plan } = go(s, { r: 0, c: 2 }, { r: 5, c: 2 });
  const ghosts = plan.cues.filter((c) => c.t === "ghost");
  expect(ghosts.map((g) => [g.at.r, g.at.c])).toEqual([
    [2, 2],
    [4, 3],
  ]);
  expect(ghosts[0].ms).toBeLessThan(ghosts[1].ms);
  expect(Object.keys(plan.motion).sort()).toEqual(["5,2", "5,3"]);
});

test("a Portal swap plays at both ends", () => {
  const s = setup(8, 8, [...KINGS, ["T", "w", 0, 0], ["R", "w", 3, 3]]);
  const { plan } = go(s, { r: 0, c: 0 }, { r: 3, c: 3 });
  expect(sheets(plan.cues)).toEqual(["ghost", "ghost", "portal", "portal"]);
  expect(Object.keys(plan.motion).sort()).toEqual(["0,0", "3,3"]);
});

test("a slide is long enough to see, longer over a distance, and never slow", () => {
  const slide = (to: Square) => {
    const s = setup(8, 8, [...KINGS, ["Q", "w", 1, 0]]);
    return settled(go(s, { r: 1, c: 0 }, to).plan);
  };
  const [near, far] = [slide({ r: 1, c: 1 }), slide({ r: 1, c: 7 })];
  expect(near).toBeGreaterThanOrEqual(240);
  expect(far).toBeGreaterThan(near);
  expect(far).toBeLessThanOrEqual(420);
});

test("castling: the rook slides too", () => {
  const s = setup(8, 8, [
    ["K", "w", 0, 4],
    ["R", "w", 0, 7],
    ["K", "b", 7, 4],
  ]);
  const { plan } = go(s, { r: 0, c: 4 }, { r: 0, c: 6 });
  expect(plan.motion["0,5"]).toMatchObject({ kind: "slide", from: { r: 0, c: 7 } });
});

test("random games on every built-in board: nothing breaks, and the rules never notice", () => {
  let seed = 7;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  let attacks = 0;
  for (const g of BUILTIN_GAMES) {
    let s = initialStateFromDesign(g.build());
    for (let ply = 0; ply < 150; ply++) {
      const moves = allLegalMoves(s);
      if (!moves.length) break;
      const takes = moves.filter((m) => m.captured);
      const from = takes.length && random(2) ? takes : moves;
      const next = applyMove(s, from[random(from.length)]);
      const before = JSON.stringify([s.board, next.board]);
      const plan = planMove(s, next);
      expect(JSON.stringify([s.board, next.board])).toBe(before);
      for (const key of Object.keys(plan?.motion ?? {})) {
        const [r, c] = key.split(",").map(Number);
        expect(next.board[r][c]).not.toBeNull();
      }
      for (const cue of plan?.cues ?? []) {
        attacks++;
        if (cue.t !== "ghost") continue;
        expect(s.board[cue.at.r][cue.at.c]).toEqual(cue.piece);
        if (!cue.shrink) {
          expect(next.board[cue.at.r][cue.at.c]).not.toEqual(cue.piece);
        }
      }
      s = next;
    }
  }
  expect(attacks).toBeGreaterThan(50);
}, 20000);

describe("sounds", () => {
  const files = Object.keys(SOUNDS);
  const board = (def: PieceDef) =>
    setup(8, 8, [...KINGS, ["u:test", "w", 1, 1], ["N", "b", 4, 4], ["N", "b", 1, 4]], [def]);
  const from = { r: 1, c: 1 };
  const to = { r: 4, c: 4 };
  test("a shot is heard when it leaves and when it lands", () => {
    for (const shot of SHOT_CHOICES) {
      const { plan } = go(board(shooter({ shot })), from, to);
      const { shot: flies, hit } = FX[shot];
      expect(plan.sounds.every((x) => files.includes(x.name))).toBe(true);
      if (!flies || !hit) continue;
      const [launch, landing] = plan.sounds;
      const fly = plan.cues.find((c) => c.t === "fly") as Cue & { t: "fly" };
      expect(plan.sounds).toHaveLength(2);
      // A trebuchet creaks before it lets go, so its sound starts with the arm.
      expect(launch).toEqual({ name: flies.sound!, delay: 0 });
      expect(landing).toEqual({ name: hit.sound, delay: fly.delay + fly.ms });
    }
  });
  test("a captured piece leaves about when its attack is heard", () => {
    for (const capture of CAPTURE_CHOICES) {
      const { plan } = go(board(shooter({ capture })), from, { r: 1, c: 4 });
      expect(plan.sounds, capture).toHaveLength(1);
      expect(plan.sounds[0].delay).toBeLessThan(plan.ms + 50);
    }
  });
  test("with animations off there is one sound, at once", () => {
    const s = board(shooter({ shot: "cannonball" }));
    const { next, plan } = go(s, from, to);
    expect(soundsOf(s, next, plan, false)).toEqual([{ name: "explosion", delay: 0 }]);
  });
  test("an undo, a reload or several moves at once are silent", () => {
    const s = board(shooter());
    const { next, plan } = go(s, from, to);
    const later = { ...next, history: [...next.history, next.history[0], next.history[0]] };
    expect(soundsOf(next, s, null, true)).toBeNull();
    expect(soundsOf(next, next, null, true)).toBeNull();
    expect(soundsOf(next, later, null, true)).toBeNull();
    expect(soundsOf(s, next, plan, true)).toHaveLength(2);
  });
  test("a game loads every sound its pieces can make", () => {
    for (const shot of SHOT_CHOICES) {
      const def = shooter({ shot });
      const { plan } = go(board(def), from, to);
      const known = [...soundsFor(def), "move", "capture"];
      for (const x of plan.sounds) expect(known).toContain(x.name);
    }
  });
});

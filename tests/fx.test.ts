// Run with: bun test tests
import { describe, expect, test } from "bun:test";
import { SOUNDS } from "../src/audio/sounds";
import {
  CAPTURE_CHOICES,
  captureFx,
  EXIT_CHOICES,
  EXITS,
  FX,
  SHOT_CHOICES,
  sheetsFor,
  shotFx,
  soundsFor,
} from "../src/fx/catalog";
import { planMove, settled, soundsOf, type Cue } from "../src/fx/plan";
import type { AttackFx } from "../src/fx/types";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves, legalMovesFrom } from "../src/game/moves";
import { applyMove, initialStateFromDesign, replayMoves } from "../src/game/rules";
import { onlyUsedLooks } from "../src/game/templates";
import type { Color, Design, GameState, PieceDef, Square } from "../src/game/types";
import { cleanDesignArt, cleanPieceArt } from "../src/lib/art-url";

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
const sheets = (cues: Cue[]) =>
  cues
    .filter((c) => !("late" in c))
    .map((c) => (c.t === "ghost" || c.t === "exit" ? c.t : c.sheet));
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
    expect(sheets(plan.cues)).toEqual(["ghost", "exit", "arrow", "hit-star"]);
    const ghost = plan.cues.find((c) => c.t === "ghost") as Cue & { t: "ghost" };
    const fly = plan.cues.find((c) => c.t === "fly") as Cue & { t: "fly" };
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
  test("no animation: just the slide, and the piece stands there until it is reached", () => {
    const plan = take("none");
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
  test("no pick: the same, and the piece is knocked over as it is reached", () => {
    const [plain, plan] = [take("none"), take()];
    expect(plan.motion).toEqual(plain.motion);
    expect(sheets(plan.cues)).toEqual(["ghost", "exit"]);
    expect(plan.sounds.map((s) => s.name)).toEqual(["capture", "fall"]);
    // The computer answers no later than before.
    expect(settled(plan)).toBe(settled(plain));
  });
  test("normal chess stays plain", () => {
    const s = setup(8, 8, [...KINGS, ["R", "w", 1, 1], ["N", "b", 1, 5]]);
    const pawnless = go({ ...s, standard: true }, { r: 1, c: 1 }, { r: 1, c: 5 }).plan;
    expect(sheets(pawnless.cues)).toEqual(["ghost"]);
    expect(pawnless.sounds.map((x) => x.name)).toEqual(["capture"]);
  });
  test("lightning strikes first, then the piece moves in", () => {
    const plan = take("lightning");
    expect(sheets(plan.cues)).toEqual(["ghost", "exit", "lightning"]);
    expect(plan.motion["1,5"]).toMatchObject({ kind: "slide", delay: 150 });
  });
  test("chomp: the piece leaps in and lands as the jaws shut", () => {
    const plan = take("chomp");
    const ghost = plan.cues.find((c) => c.t === "ghost")!;
    const m = plan.motion["1,5"];
    const exit = plan.cues.find((c) => c.t === "exit") as Cue & { t: "exit" };
    expect(m.kind).toBe("leap");
    expect(exit.delay).toBe(ghost.ms);
    // It is flat between the jaws just after the piece lands.
    expect(exit.delay + exit.ms).toBeCloseTo(m.delay + m.ms + 30);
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
      expect(plan.sounds.filter((s) => !s.exit)).toHaveLength(2);
      // A trebuchet creaks before it lets go, so its sound starts with the arm.
      expect(launch).toEqual({ name: flies.sound!, delay: 0 });
      expect(landing).toEqual({ name: hit.sound, delay: fly.delay + fly.ms });
    }
  });
  test("a captured piece leaves about when its attack is heard", () => {
    for (const capture of CAPTURE_CHOICES) {
      const { plan } = go(board(shooter({ capture })), from, { r: 1, c: 4 });
      expect(
        plan.sounds.filter((s) => !s.exit),
        capture,
      ).toHaveLength(1);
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
    expect(soundsOf(s, next, plan, true)).toEqual(plan.sounds);
  });
  test("a captured piece leaves in the way of its attack, never before the hit", () => {
    for (const shot of SHOT_CHOICES) {
      const def = shooter({ shot });
      const { plan } = go(board(def), from, to);
      const exit = plan.cues.find((c) => c.t === "exit") as (Cue & { t: "exit" }) | undefined;
      expect(exit?.how).toBe(FX[shot].exit);
      if (!exit) continue;
      const ghost = plan.cues.find((c) => c.t === "ghost")!;
      expect(exit.delay).toBe(ghost.ms);
      const { sheet, sound, lands = 0 } = EXITS[exit.how];
      expect(plan.sounds.filter((s) => s.exit)).toEqual(
        sound ? [{ name: sound, delay: exit.delay + lands, exit: true }] : [],
      );
      if (sheet) expect(sheetsFor(def)).toContain(sheet);
      const hits = plan.sounds.filter((s) => !s.exit).map((s) => s.delay);
      if (FX[shot].shot) expect(exit.delay).toBeGreaterThanOrEqual(Math.max(...hits) - 60);
    }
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

describe("the maker's pick for captured pieces", () => {
  const board = (fx?: PieceDef["fx"]) =>
    setup(
      8,
      8,
      [...KINGS, ["u:test", "w", 0, 0], ["N", "b", 0, 3], ["B", "b", 3, 3]],
      [shooter(fx)],
    );
  const take = (s: GameState, to: Square, style?: Parameters<typeof planMove>[2]) => {
    const { next } = go(s, { r: 0, c: 0 }, to);
    return planMove(s, next, style)!;
  };
  const how = (p: { cues: Cue[] }) => p.cues.flatMap((c) => (c.t === "exit" ? [c.how] : []));
  const near = { r: 0, c: 3 };
  const far = { r: 3, c: 3 };

  test("left alone, it goes with the attack", () => {
    expect(how(take(board(), near))).toEqual(["fall"]);
    expect(how(take(board({ shot: "ice" }), far))).toEqual(["frost"]);
  });
  test("a piece's pick counts for both ways it attacks", () => {
    const s = board({ shot: "ice", exit: "dissolve" });
    expect(how(take(s, near))).toEqual(["dissolve"]);
    expect(how(take(s, far))).toEqual(["dissolve"]);
  });
  test("a game's pick covers every piece, unless the piece has its own", () => {
    expect(how(take(board({ shot: "fire" }), far, "frost"))).toEqual(["frost"]);
    expect(how(take(board({ exit: "ash" }), near, "frost"))).toEqual(["ash"]);
    const s = setup(8, 8, [...KINGS, ["R", "w", 0, 0], ["N", "b", 0, 3]]);
    expect(how(take(s, near, "shatter"))).toEqual(["shatter"]);
  });
  test("a picked way of leaving is seen before the other piece covers it", () => {
    for (const id of ["burn", "sink", "dissolve", "ash", "crumble", "frost"] as const) {
      const p = take(board(), near, id);
      const gone = p.cues.find((c) => c.t === "exit")!;
      const m = p.motion["0,3"] as { delay: number; ms: number };
      const starts = "delay" in gone ? gone.delay : 0;
      expect(starts).toBeGreaterThan(0);
      expect(m.delay + Math.round(m.ms * 0.7) - starts).toBeGreaterThanOrEqual(EXITS[id].seen!);
    }
  });
  test("disappearing at once shows and sounds like nothing extra", () => {
    const p = take(board({ exit: "none" }), near);
    expect(how(p)).toEqual([]);
    expect(p.sounds.some((x) => x.exit)).toBe(false);
  });
  test("a name we don't know is ignored", () => {
    expect(how(take(board({ exit: "toString" as never }), near, "x" as never))).toEqual(["fall"]);
  });
  test("each choice can be drawn and heard, and the sound is the chosen one", () => {
    for (const { id } of EXIT_CHOICES) {
      if (id === "none") continue;
      const p = take(board(), near, id);
      expect(how(p)).toEqual([id]);
      expect(p.sounds.find((x) => x.exit)?.name).toBe(EXITS[id].sound!);
      expect(settled(p) - settled(take(board(), near))).toBeLessThan(350);
      expect(soundsFor(shooter({ exit: id }))).toContain(EXITS[id].sound!);
    }
  });
});

describe("a pick that was saved and opened again", () => {
  const saved = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  const put = (id: string, color: Color, r: number, c: number) => ({ pieceId: id, color, r, c });
  const game = (art?: Design["art"], fx?: PieceDef["fx"]): Design => ({
    rows: 8,
    cols: 8,
    placements: [
      put("K", "w", 0, 7),
      put("K", "b", 7, 7),
      put("u:test", "w", 0, 0),
      put("N", "b", 0, 3),
      put("R", "b", 7, 0),
      put("P", "w", 1, 0),
    ],
    reserves: { w: {}, b: {} },
    customPieces: [shooter(fx)],
    ...(art ? { art } : {}),
  });
  /** What saving, sharing and starting an online game do to it before it's stored. */
  const stored = (d: Design) => saved(cleanDesignArt(onlyUsedLooks(saved(d))));
  const looks = { R: { from: "library" as const, id: "castle" } };

  test("a piece keeps its pick, and one from before has none", () => {
    expect(saved(cleanPieceArt(shooter({ exit: "sink" }))).fx?.exit).toBe("sink");
    expect(saved(cleanPieceArt(shooter())).fx).toBeUndefined();
  });
  test("a game keeps its pick, with or without other looks, and one from before is unchanged", () => {
    expect(stored(game({ capture: "burn" })).art).toEqual({ capture: "burn" });
    expect(
      stored(game({ capture: "burn", looks: { N: { from: "library", id: "x" } } })).art?.capture,
    ).toBe("burn");
    // The only look belongs to a piece that left the game.
    expect(stored(game({ capture: "burn", looks: { Q: looks.R } })).art).toEqual({
      capture: "burn",
    });
    expect(stored(game())).toEqual(saved(game()));
  });
  test("online, both players see the same captures", () => {
    for (const [art, fx, want] of [
      [{ capture: "burn" }, { exit: "dissolve" }, ["dissolve", "burn"]],
      [{ capture: "none" }, undefined, []],
      [undefined, undefined, ["fall", "fall"]],
    ] as [Design["art"], PieceDef["fx"], string[]][]) {
      const design = stored(game(art, fx));
      const start = initialStateFromDesign(design);
      const one = legalMovesFrom(start, { r: 0, c: 0 }).find((m) => m.to.r === 0 && m.to.c === 3)!;
      const mid = applyMove(start, one);
      const two = legalMovesFrom(mid, { r: 7, c: 0 }).find((m) => m.to.r === 1 && m.to.c === 0)!;
      // The mover plays it straight away. The other side gets the design and the moves as text.
      const theirs = saved(design);
      const moves = saved([one, two]);
      const seen: string[] = [];
      for (const n of [1, 2]) {
        const mine = replayMoves([one, two].slice(0, n - 1), initialStateFromDesign(design));
        const a = planMove(mine, applyMove(mine, [one, two][n - 1]), design.art?.capture)!;
        const b = planMove(
          replayMoves(moves.slice(0, n - 1), initialStateFromDesign(theirs)),
          replayMoves(moves.slice(0, n), initialStateFromDesign(theirs)),
          theirs.art?.capture,
        )!;
        expect(b).toEqual(a);
        for (const c of b.cues) if (c.t === "exit") seen.push(c.how);
      }
      expect(seen).toEqual(want);
    }
  });
});

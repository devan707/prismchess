// Run with: bun test tests
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { SOUNDS } from "../src/audio/sounds";
import {
  attackSound,
  CAPTURE_CHOICES,
  CAPTURE_SOUNDS,
  EXIT_CHOICES,
  FX,
  MOVE_SOUNDS,
  SHOT_CHOICES,
  soundsFor,
} from "../src/fx/catalog";
import { planMove, soundsOf } from "../src/fx/plan";
import type { CaptureSound, MoveSound, PieceFx } from "../src/fx/types";
import { designKey } from "../src/game/design-key";
import { legalMovesFrom } from "../src/game/moves";
import { PIECE_LIBRARY } from "../src/game/pieces";
import { applyMove, initialStateFromDesign, replayMoves } from "../src/game/rules";
import { onlyUsedLooks } from "../src/game/templates";
import type { Color, Design, PieceDef } from "../src/game/types";
import { cleanDesignArt, cleanPieceArt } from "../src/lib/art-url";

const MOVES = Object.keys(MOVE_SOUNDS) as MoveSound[];
const TAKES = Object.keys(CAPTURE_SOUNDS) as CaptureSound[];
const piece = (fx?: PieceFx): PieceDef => ({
  id: "u:test",
  name: "Test",
  glyph: "T",
  options: [
    {
      steps: [{ direction: { kind: "absolute", dir: "any-orth" }, distance: "unlimited", jumps: false, captures: true }],
      kind: "move-or-capture",
      condition: "none",
    },
  ],
  rangedCapture: { spec: { leaps: [{ dr: 3, dc: 3 }] }, timing: "replace" },
  fx,
});
const put = (pieceId: string, color: Color, r: number, c: number) => ({ pieceId, color, r, c });
const game = (fx?: PieceFx): Design => ({
  rows: 8,
  cols: 8,
  placements: [put("K", "w", 0, 7), put("K", "b", 7, 7), put("u:test", "w", 1, 1), put("N", "b", 1, 4), put("N", "b", 4, 4)],
  reserves: { w: {}, b: {} },
  customPieces: [piece(fx)],
});
const from = { r: 1, c: 1 };
const go = (fx: PieceFx | undefined, r: number, c: number) => {
  const s = initialStateFromDesign(game(fx));
  const move = legalMovesFrom(s, from).find((m) => m.to.r === r && m.to.c === c)!;
  const next = applyMove(s, move);
  return { s, next, move, plan: planMove(s, next)! };
};
const names = (fx: PieceFx | undefined, r: number, c: number) => go(fx, r, c).plan.sounds.map((x) => x.name);
const [walk, take, shoot] = [[1, 3], [1, 4], [4, 4]] as const;

describe("the choices", () => {
  test("every one has a short file of its own that the game can play", () => {
    for (const { sound } of [...Object.values(MOVE_SOUNDS), ...Object.values(CAPTURE_SOUNDS)]) {
      expect(SOUNDS[sound]).toBeDefined();
      expect(existsSync(`${import.meta.dir}/../src/assets/sfx/${sound}.mp3`), sound).toBe(true);
    }
  });
  test("moving stays softer than capturing", () => {
    const loudest = Math.max(...Object.values(MOVE_SOUNDS).map((m) => SOUNDS[m.sound].level));
    expect(loudest).toBeLessThan(SOUNDS.capture.level);
  });
});

describe("when it moves", () => {
  test("no pick: the usual tap, as before", () => expect(names(undefined, ...walk)).toEqual(["move"]));
  test("a pick is heard in place of the tap", () => {
    for (const move of MOVES) expect(names({ move }, ...walk)).toEqual([MOVE_SOUNDS[move].sound]);
  });
  test("stone lands when the piece does; the others start as it leaves", () => {
    const usual = go(undefined, ...walk).plan.sounds[0].delay;
    expect(go({ move: "stone" }, ...walk).plan.sounds[0].delay).toBe(usual);
    expect(go({ move: "gallop" }, ...walk).plan.sounds[0].delay).toBe(0);
  });
  test("a capture is always heard, and it is the last thing heard", () => {
    for (const move of MOVES) {
      const heard = go({ move, exit: "none" }, ...take).plan.sounds.map((x) => x.name);
      expect(heard).toEqual(MOVE_SOUNDS[move].lands ? ["capture"] : [MOVE_SOUNDS[move].sound, "capture"]);
      const { s, next, plan } = go({ move }, ...take);
      expect(soundsOf(s, next, plan, false)).toEqual([{ name: "capture", delay: 0 }]);
    }
  });
});

describe("when it captures", () => {
  test("no pick: every attack sounds as before", () => {
    for (const capture of CAPTURE_CHOICES) {
      const heard = names({ capture }, ...take);
      expect(heard[0]).toBe(attackSound(piece({ capture })));
    }
    expect(names(undefined, ...take)).toEqual(["capture", "fall"]);
  });
  test("a pick is the one sound of the capture, with every attack and every way of leaving", () => {
    for (const captureSound of TAKES)
      for (const capture of CAPTURE_CHOICES)
        for (const exit of [undefined, ...EXIT_CHOICES.map((e) => e.id)]) {
          const want = CAPTURE_SOUNDS[captureSound].sound;
          expect(names({ captureSound, capture, exit }, ...take), `${capture} ${exit}`).toEqual([want]);
        }
  });
  test("it is heard when the attack's own sound would be", () => {
    for (const capture of CAPTURE_CHOICES) {
      const own = go({ capture }, ...take).plan.sounds[0].delay;
      expect(go({ capture, captureSound: "blade" }, ...take).plan.sounds[0].delay).toBe(own);
    }
  });
  test("a shot still leaves with its own sound, and lands with the pick", () => {
    for (const shot of SHOT_CHOICES) {
      const heard = names({ shot, captureSound: "glass" }, ...shoot);
      const launch = FX[shot].shot?.sound;
      if (shot !== "none") expect(heard, shot).toEqual(launch ? [launch, "shatter"] : ["shatter"]);
    }
  });
  test("nothing of it is heard on a plain move", () => {
    expect(names({ captureSound: "thunder" }, ...walk)).toEqual(["move"]);
  });
});

test("a game loads every sound its pieces can make", () => {
  for (const move of MOVES)
    for (const captureSound of TAKES) {
      const fx: PieceFx = { move, captureSound, capture: "chomp", shot: "boulder" };
      const known = [...soundsFor(piece(fx)), "move", "capture"];
      for (const to of [walk, take, shoot]) for (const n of names(fx, ...to)) expect(known).toContain(n);
    }
});

describe("names we don't know", () => {
  const odd = (x: unknown) => ({ move: x, captureSound: x }) as unknown as PieceFx;
  test("play the usual sounds and break nothing", () => {
    for (const x of ["trumpet", "", "constructor", "__proto__", 7, null, {}, []]) {
      expect(names(odd(x), ...walk)).toEqual(["move"]);
      expect(names(odd(x), ...take)).toEqual(["capture", "fall"]);
      expect(() => soundsFor(piece(odd(x)))).not.toThrow();
    }
  });
});

describe("saved, shared and played online", () => {
  const saved = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  const stored = (d: Design) => saved(cleanDesignArt(onlyUsedLooks(saved(d))));
  const fx: PieceFx = { move: "wings", captureSound: "thunder" };
  test("a piece keeps its picks, and one from before has none", () => {
    expect(saved(cleanPieceArt(piece(fx))).fx).toEqual(fx);
    expect(saved(cleanPieceArt(piece())).fx).toBeUndefined();
  });
  test("a game keeps them, and other sounds don't make it another game", () => {
    expect(stored(game(fx)).customPieces![0].fx).toEqual(fx);
    expect(designKey(game(fx))).toBe(designKey(game()));
  });
  test("both players hear the same", () => {
    const theirs = stored(game(fx));
    for (const to of [walk, take, shoot]) {
      const { move, plan } = go(fx, ...to);
      const start = initialStateFromDesign(theirs);
      const seen = planMove(start, replayMoves(saved([move]), initialStateFromDesign(theirs)))!;
      expect(seen.sounds).toEqual(plan.sounds);
    }
  });
});

test("the game's own pieces sound as they did", () => {
  for (const def of Object.values(PIECE_LIBRARY)) expect(def.fx?.move ?? def.fx?.captureSound).toBeUndefined();
});

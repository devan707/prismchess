import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { initialStateFromDesign } from "../src/game/rules";
import type { Design, PieceId } from "../src/game/types";
import { normalizeLearned, TUNABLE } from "../src/game/ai/learned";
import { DEFAULT_PLAYBOOK, normalizePlaybook, setActivePlaybookSnapshot } from "../src/game/ai/playbook";
import {
  canPractice,
  learnFrom,
  ownValues,
  Practice,
  practicePieces,
  randomFrom,
  type Sample,
} from "../src/game/ai/practice";
import { Thinker } from "../src/game/ai/think";
import { boardCode, edgeInWords, freshTraining, resultInWords } from "../src/game/ai/training";
import { edgeFrom, noTally, verdict } from "../src/game/ai/verdict";

const menagerie = BUILTIN_GAMES[3].build() as Design;
const quick = { ms: 1e6, nodes: 3000, depth: 40, random: 0, wobble: 0, openingSpread: 0 };

test("practice plays whole games on a board full of special pieces", () => {
  expect(canPractice(menagerie)).toBe(true);
  const p = new Practice(menagerie, randomFrom(5));
  const g = p.game(null);
  expect([0, 0.5, 1]).toContain(g.r);
  expect(g.plies).toBeGreaterThan(8);
  const width = 3 * practicePieces(menagerie).length + TUNABLE.length + 1;
  for (const s of g.snaps) expect(s.length).toBe(width);
  // The same start gives the same game, so a result can be checked again.
  expect(new Practice(menagerie, randomFrom(5)).game(null)).toEqual(g);
  const pair = p.pair({ worth: {}, judgement: {} }, null);
  expect(pair.white.length).toBe(2);
  expect(pair.score).toBeGreaterThanOrEqual(0);
  expect(pair.score).toBeLessThanOrEqual(2);
});

test("a piece that wins games is worth more, within limits", () => {
  const ids = practicePieces(menagerie),
    own = ownValues(menagerie),
    random = randomFrom(3);
  const at = (id: string) => ids.indexOf(id);
  const samples: Sample[] = Array.from({ length: 400 }, () => {
    const archer = random() < 0.5 ? 1 : -1,
      wizard = random() < 0.5 ? 1 : -1;
    const s = ids.map(() => 0).concat(TUNABLE.map(() => 0), 0);
    s[at("A")] = archer;
    s[at("W")] = wizard;
    // The Archer decides nearly every game, and the Wizard none.
    return { r: random() < 0.95 === archer > 0 ? 1 : 0, plies: 60, snaps: [s] };
  });
  const l = learnFrom(samples, ids, own);
  expect(l.worth.A).toBeGreaterThan(1.3);
  expect(l.worth.W).toBeLessThan(0.8);
  for (const v of Object.values(l.worth)) {
    expect(v).toBeGreaterThanOrEqual(0.5);
    expect(v).toBeLessThanOrEqual(2);
  }
  expect(l.worth.D).toBeUndefined();
});

test("a new version only takes over when it clearly wins more", () => {
  const random = randomFrom(11);
  const kept = (chance: number) => {
    let n = 0;
    for (let run = 0; run < 300; run++) {
      const t = noTally();
      let v = verdict(t);
      while (v === "more") {
        const score = (random() < chance ? 1 : 0) + (random() < chance ? 1 : 0);
        t.pairs++;
        t.points += score;
        t.squares += score * score;
        v = verdict(t);
      }
      if (v === "keep") n++;
    }
    return n / 300;
  };
  expect(kept(0.45)).toBeLessThan(0.02);
  expect(kept(0.5)).toBeLessThan(0.1);
  expect(kept(0.62)).toBeGreaterThan(0.9);
});

test("nothing learned makes the computer give a piece away or miss a free one", () => {
  const board = (placements: Array<[string, string, string]>): Design =>
    ({
      ...BUILTIN_GAMES[0].build(),
      placements: placements.map(([color, id, sq]) => ({
        color,
        pieceId: id as PieceId,
        r: Number(sq[1]) - 1,
        c: sq.charCodeAt(0) - 97,
      })),
    }) as Design;
  // The rook on d4 can take the queen on d7, and must not take the guarded pawn on a4.
  const free = board([
    ["w", "K", "g1"], ["w", "R", "d4"], ["w", "P", "g2"], ["w", "P", "h2"],
    ["b", "K", "g8"], ["b", "Q", "d7"], ["b", "P", "a4"], ["b", "P", "b5"], ["b", "P", "g7"],
  ]);
  for (const queen of [0.5, 2])
    for (const rook of [0.5, 2])
      for (const pawn of [0.5, 2]) {
        const trained = normalizeLearned({ worth: { Q: queen, R: rook, P: pawn }, judgement: { mobility: 2.5, kingRing: 0 } });
        setActivePlaybookSnapshot(normalizePlaybook({ ...DEFAULT_PLAYBOOK, trained }));
        const m = new Thinker().choose(initialStateFromDesign(free), quick)!.move!;
        expect([m.piece.id, m.captured?.id]).toEqual(["R", "Q"]);
      }
  setActivePlaybookSnapshot(null);
});

test("moving a piece starts the counts again", () => {
  const moved = { ...menagerie, placements: menagerie.placements.map((p, i) => (i ? p : { ...p, r: 3 })) };
  expect(boardCode(moved)).not.toBe(boardCode(menagerie));
  expect(boardCode({ ...menagerie, placements: [...menagerie.placements].reverse() })).toBe(boardCode(menagerie));
});

test("it only says a side has an edge when the games show it", () => {
  const t = (w: number, b: number, d: number) => ({ ...freshTraining("x"), sides: { w, b, d } });
  expect(edgeInWords(t(20, 10, 0))).toContain("Not enough games");
  expect(edgeInWords(t(100, 95, 20))).toContain("Neither side");
  expect(edgeInWords(t(200, 80, 20))).toContain("White has a real edge");
  expect(edgeInWords(t(80, 200, 20))).toContain("Black has an edge");
  expect(edgeFrom({ w: 50, b: 50, d: 0 }).give).toBeCloseTo(0.098, 2);
  expect(resultInWords(t(100, 100, 0))).toBe("");
  expect(resultInWords({ ...t(100, 100, 0), misses: 2, done: true })).toMatch(/^No\./);
});


test("a board with only game-ending first moves doesn't loop forever looking for an opening", () => {
  const design = { rows: 3, cols: 3, reserves: { w: {}, b: {} }, placements: [{ pieceId: "K", color: "w", r: 0, c: 0 }, { pieceId: "K", color: "b", r: 2, c: 2 }], rules: { win: "capture" } } as Design;
  const p = new Practice(design, randomFrom(19));
  const g = p.game(null);
  expect(g.plies).toBeLessThanOrEqual(200);
  expect([0, 0.5, 1]).toContain(g.r);
});

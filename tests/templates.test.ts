import { expect, test } from "bun:test";
import { Position, Rules, coreKey, coreSupports, moveKeyOf } from "../src/game/ai/core";
import { validateDesign } from "../src/game/design";
import { allLegalMoves, applyMoveToState, inCheck, pseudoMovesFrom } from "../src/game/moves";
import { buildRegistry, PIECE_LIBRARY } from "../src/game/pieces";
import { gameStatus, initialStateFromDesign } from "../src/game/rules";
import { isStandardChess } from "../src/game/standard";
import { canCastle } from "../src/game/castling";
import {
  crowned, describeGame, findTemplate, layoutTemplate, lostCastling, lostPromotion, NORMAL_MOVES,
  onlyUsedLooks, ownMovesFrom, putBack, slotsOf, standIns, swapPiece, TEMPLATES,
} from "../src/game/templates";
import type { Design, PieceDef } from "../src/game/types";

const chess = TEMPLATES[0];
const base = chess.build();
const slot = (d: Design, id: string) => slotsOf(d, base).find((s) => s.id === id)!;
const own = (id: string, over: Partial<PieceDef> = {}): PieceDef => ({ ...ownMovesFrom(slot(base, id)), id: `u:own${id}`, facesForward: true, ...over });

test("standard chess leads, by that name, and every template can be played", () => {
  expect(chess).toMatchObject({ id: "classic-8", name: "Standard chess" });
  expect(isStandardChess(base)).toBe(true);
  expect(TEMPLATES).toHaveLength(7);
  for (const t of TEMPLATES) {
    const d = t.build();
    expect([t.id, validateDesign(d, buildRegistry(d.customPieces))]).toEqual([t.id, null]);
    expect([d.rows, d.cols]).toEqual([t.rows, t.cols]);
  }
  expect(findTemplate("nothing")).toBeNull();
});

test("a new look alone leaves standard chess standard", () => {
  const d: Design = { ...base, art: { looks: { N: { from: "library", id: "animals/fox" } } } };
  expect(isStandardChess(d)).toBe(true);
  expect(lostCastling(d, base)).toBe(false);
  expect(describeGame(chess, d, base)).toContain("The rules are the same");
});

test("pieces are listed in the usual order, and a stand-in keeps its place", () => {
  expect(slotsOf(base, base).map((s) => [s.id, s.each])).toEqual([["K", 1], ["Q", 1], ["R", 2], ["B", 2], ["N", 2], ["P", 8]]);
  const d = swapPiece(base, "R", PIECE_LIBRARY.D);
  expect(slotsOf(d, base).map((s) => s.id)).toEqual(["K", "Q", "D", "B", "N", "P"]);
  expect(slot(d, "D").was.map((x) => x.id)).toEqual(["R"]);
});

test("putting a piece back works after swaps, and after two kinds became one", () => {
  let d = swapPiece(base, "N", PIECE_LIBRARY.D);
  d = swapPiece(d, "D", own("N"));
  expect(d.customPieces.map((p) => p.id)).toEqual(["u:ownN"]);
  d = putBack(d, "u:ownN", base);
  expect(isStandardChess(d)).toBe(true);
  expect(d.customPieces).toEqual([]);
  const merged = swapPiece(swapPiece(base, "N", PIECE_LIBRARY.R), "B", PIECE_LIBRARY.R);
  expect(slot(merged, "R")).toMatchObject({ each: 6 });
  expect(isStandardChess(putBack(merged, "R", base))).toBe(true);
});

test("only pieces that fit are offered", () => {
  const ids = (d: Design, id: string) => standIns(d, slot(d, id)).map((p) => p.id);
  expect(ids(base, "K")).toEqual(["G", "L"]);
  expect(ids(base, "N")).toContain("E");
  expect(ids(base, "Q")).not.toContain("E");
  expect(ids(base, "Q")).not.toContain("P");
  expect(ids(base, "P")).toContain("S");
  // A second pair of linked knights would leave neither knowing its twin.
  expect(ids(swapPiece(base, "N", PIECE_LIBRARY.E), "R")).not.toContain("E");
  for (const from of ["K", "Q", "R", "B", "N", "P"]) {
    for (const to of standIns(base, slot(base, from))) {
      const d = swapPiece(base, from, to);
      expect([from, to.id, validateDesign(d, buildRegistry(d.customPieces))]).toEqual([from, to.id, null]);
      expect(allLegalMoves(initialStateFromDesign(d)).length).toBeGreaterThan(0);
    }
  }
});

test("castling and promotion: the player is told when a swap ends them", () => {
  expect(canCastle(base)).toBe(true);
  expect(lostCastling(swapPiece(base, "R", PIECE_LIBRARY.D), base)).toBe(true);
  expect(lostCastling(swapPiece(base, "K", PIECE_LIBRARY.G), base)).toBe(true);
  expect(lostCastling(swapPiece(base, "N", PIECE_LIBRARY.D), base)).toBe(false);
  expect(TEMPLATES.filter((t) => canCastle(t.build())).map((t) => t.id)).toEqual(["classic-8", "mini-6"]);
  expect(lostPromotion(slot(swapPiece(base, "P", PIECE_LIBRARY.S), "S"))).toBe(false);
  const guards = swapPiece(base, "P", PIECE_LIBRARY.H);
  expect(lostPromotion(slot(guards, "H"))).toBe(true);
  expect(describeGame(chess, guards, base)).toBe("Standard chess, with the King's Hand in place of the Pawn. What stands in for the pawns doesn't promote.");
  expect(describeGame(chess, swapPiece(base, "R", PIECE_LIBRARY.D), base)).toBe("Standard chess, with the Dragon in place of the Rook. There is no castling.");
});

test("the builder's version of each normal piece moves like the real one", () => {
  // Alone in the middle, and in the opening position, on both sides.
  const targets = (d: Design, r: number, c: number, turn: "w" | "b") =>
    [...new Set(pseudoMovesFrom({ ...initialStateFromDesign(d), turn }, { r, c }).filter((m) => m.kind !== "castle").map((m) => `${m.to.r},${m.to.c}`))].sort();
  for (const id of Object.keys(NORMAL_MOVES)) {
    const mine = own(id);
    for (const color of ["w", "b"] as const) {
      const one = (pieceId: string): Design => ({
        rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [mine],
        placements: [{ r: color === "w" ? 1 : 6, c: 3, pieceId, color }, { r: color === "w" ? 2 : 5, c: 4, pieceId: "N", color: color === "w" ? "b" : "w" }],
      });
      expect([id, color, targets(one(mine.id), color === "w" ? 1 : 6, 3, color)]).toEqual([id, color, targets(one(id), color === "w" ? 1 : 6, 3, color)]);
    }
  }
});

test("a king with moves of its own can be checked and mated, and the computer agrees with the rules", () => {
  const leaper = crowned(own("N"));
  expect(leaper).toMatchObject({ royal: true });
  const d = swapPiece(base, "K", leaper);
  expect(validateDesign(d, buildRegistry(d.customPieces))).toBeNull();
  let s = initialStateFromDesign(d);
  expect(coreSupports(s)).toBe(true);
  let seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const buf = new Int32Array(8192);
  for (let game = 0; game < 6; game++) {
    s = initialStateFromDesign(d);
    for (let ply = 0; ply < 60; ply++) {
      const legal = allLegalMoves(s);
      const rules = new Rules(s.rows, s.cols, s);
      const p = new Position(rules);
      p.load(s);
      expect(p.royalAttacked(p.stm)).toBe(inCheck(s, s.turn));
      const got = new Set<string>();
      for (const m of Array.from(buf.subarray(0, p.gen(buf)))) if (p.make(m)) { p.unmake(); got.add(coreKey(m, rules)); }
      expect([...got].sort()).toEqual([...new Set(legal.map((m) => moveKeyOf(m, rules)))].sort());
      if (!legal.length) break;
      s = applyMoveToState(s, legal[Math.floor(rnd() * legal.length)]);
    }
  }
  // Cornered: every square it can leap to is covered, and it's attacked.
  const mate = initialStateFromDesign({
    rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [leaper],
    placements: [
      { r: 7, c: 0, pieceId: leaper.id, color: "b" }, { r: 0, c: 7, pieceId: leaper.id, color: "w" },
      { r: 5, c: 7, pieceId: "R", color: "w" }, { r: 6, c: 7, pieceId: "R", color: "w" }, { r: 0, c: 0, pieceId: "R", color: "w" },
    ],
  });
  expect(gameStatus({ ...mate, turn: "b" }).kind).toBe("checkmate");
});

test("saved layouts become templates, without pieces that are gone", () => {
  const t = layoutTemplate({ id: "x", name: "Mine", backRank: ["R", "u:gone", "K", "R"], pawnId: "P" });
  const d = t.build();
  expect(findTemplate("layout:x", [{ id: "x", name: "Mine", backRank: ["K"], pawnId: null }])?.name).toBe("Mine");
  expect(d.placements.some((p) => p.pieceId === "u:gone")).toBe(false);
  expect(validateDesign(d, buildRegistry(d.customPieces))).toBeNull();
});

test("looks for pieces that left the game aren't sent along", () => {
  const fox = { from: "library", id: "animals/fox" } as const;
  const d = swapPiece({ ...base, art: { set: "marble", looks: { N: fox, B: fox } } }, "N", PIECE_LIBRARY.D);
  expect(onlyUsedLooks(d).art).toEqual({ set: "marble", looks: { B: fox } });
  expect(onlyUsedLooks({ ...base, art: { looks: { D: fox } } }).art).toBeUndefined();
});

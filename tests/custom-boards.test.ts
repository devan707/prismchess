import { describe, expect, test } from "bun:test";
import type { Design, Move, PieceId, Placement, Square } from "../src/game/types";
import { allLegalMoves, applyMoveToState, legalMovesFrom } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, startProblem } from "../src/game/rules";
import { cutSquares, goneSquares, MAX_SIDE, sizeInWords, squaresProblem, withSquares } from "../src/game/squares";
import { designProblem, refereeMove } from "../src/lib/match-rules";
import { draftId, PRESETS, validateDesign } from "../src/game/design";
import { designKey } from "../src/game/design-key";
import { boardCode } from "../src/game/ai/training";
import { buildRegistry } from "../src/game/pieces";
import { mirrorSquare, writeSquare } from "../src/game/placing";
import { goneAt } from "../src/game/squares";
import { BUILTIN_GAMES } from "../src/game/library";
import { rulesInWords } from "../src/game/explain";
import { canCastle } from "../src/game/castling";
import { chooseMove } from "../src/game/ai/index";

/** "e4" to a square. */
const at = (s: string): Square => ({ c: s.charCodeAt(0) - 97, r: Number(s.slice(1)) - 1 });
const name = (s: Square) => `${String.fromCharCode(97 + s.c)}${s.r + 1}`;
const put = (list: string): Placement[] =>
  list.split(" ").filter(Boolean).map((x) => ({ color: x[0] as "w" | "b", pieceId: x[1] as PieceId, ...at(x.slice(2)) }));
const board = (pieces: string, gone = "", rows = 8, cols = 8): Design =>
  withSquares({ rows, cols, placements: put(pieces), reserves: { w: {}, b: {} }, customPieces: [] },
    gone.split(" ").filter(Boolean).map((s) => ({ ...at(s), is: "gone" as const })));
const from = (d: Design, s: string) => [...new Set(legalMovesFrom(initialStateFromDesign(d), at(s)).map((m) => name(m.to)))].sort();
const KINGS = "wKa1 bKh8 ";

describe("squares cut out of the board", () => {
  test("sliding pieces stop at a gap", () => {
    expect(from(board("wKa1 bKh8 wRd4", "d6 f4 d2"), "d4")).toEqual(["a4", "b4", "c4", "d3", "d5", "e4"]);
  });
  test("a Knight goes over gaps but never lands on one", () => {
    expect(from(board(`${KINGS}wNd4`, "d5 e4 e5 c4 d3 f5"), "d4")).toEqual(["b3", "b5", "c2", "c6", "e2", "e6", "f3"]);
  });
  test("a gap keeps a Rook from giving check", () => {
    const s = initialStateFromDesign(board("wKa1 bKa8 bRe1", "c1"));
    expect(gameStatus(s)).toEqual({ kind: "playing", check: false });
    expect(gameStatus(initialStateFromDesign(board("wKa1 bKa8 bRe1")))).toEqual({ kind: "playing", check: true });
  });
  test("a pawn turns into another piece on the last square that's left ahead of it", () => {
    const d = board(`${KINGS}wPd5`, "d7 d8");
    const moves = legalMovesFrom(initialStateFromDesign(d), at("d5"));
    expect(moves.map((m) => name(m.to))).toContain("d6");
    expect(moves.every((m) => m.kind === "promotion" || !!m.promotion)).toBe(true);
    // With the last square still there, the middle gap just stops it.
    expect(from(board(`${KINGS}wPd5`, "d6"), "d5")).toEqual([]);
  });
  test("a pawn's first two squares follow the shape", () => {
    expect(from(board(`${KINGS}wPd2`), "d2")).toEqual(["d3", "d4"]);
    expect(from(board(`${KINGS}wPd2`, "d3"), "d2")).toEqual([]);
    // The first two squares of this column are gone, so d3 is its first and d4 its second.
    expect(from(board(`${KINGS}wPd4`, "d1 d2"), "d4")).toEqual(["d5", "d6"]);
    expect(from(board(`${KINGS}wPd3`, "d1 d2"), "d3")).toEqual(["d4"]);
  });
  test("no castling over a gap", () => {
    const open = board("wKe1 wRh1 wRa1 bKe8");
    const cut = board("wKe1 wRh1 wRa1 bKe8", "f1");
    const castles = (d: Design) => legalMovesFrom(initialStateFromDesign(d), at("e1")).filter((m) => m.kind === "castle").length;
    expect(castles(open)).toBe(2);
    expect(castles(cut)).toBe(1);
    expect(canCastle(cut)).toBe(true);
    expect(canCastle(board("wKe1 wRh1 bKe8", "g1"))).toBe(false);
  });
  test("nothing ever stands on a gap, whatever the pieces", () => {
    const d = board("wKa1 bKh8 wDd4 wAc2 wNb1 wXe2 bDe5 bWf7 bMc7 bQd8", "d5 e4 c3 f6 b7 g2 a8 h1");
    let s = initialStateFromDesign(d);
    for (let ply = 0; ply < 60; ply++) {
      const moves = allLegalMoves(s);
      if (!moves.length) break;
      for (const m of moves) expect(goneSquares(d).some((g) => g.r === m.to.r && g.c === m.to.c)).toBe(false);
      s = applyMove(s, moves[(ply * 7919) % moves.length]);
      for (const g of goneSquares(d)) expect(s.board[g.r][g.c]).toBeUndefined();
    }
  });
});

describe("making the shape", () => {
  const d = board("wKe1 bKe8 wRa1");
  test("cutting a square takes the piece on it, and putting it back leaves an empty square", () => {
    const cut = cutSquares(d, [at("a1"), at("a2")], true);
    expect(goneSquares(cut)).toEqual([{ r: 0, c: 0, is: "gone" }, { r: 1, c: 0, is: "gone" }] as never);
    expect(cut.placements.map((p) => p.pieceId)).toEqual(["K", "K"]);
    const back = cutSquares(cut, [at("a1"), at("a2")], false);
    expect("squares" in back).toBe(false);
    expect(sizeInWords(cut)).toBe("8×8, 2 squares cut out");
    expect(sizeInWords(back)).toBe("8×8");
  });
  test("a smaller board drops the gaps outside it", () => {
    const cut = cutSquares(d, [at("h8"), at("b2")], true);
    expect(goneSquares(withSquares({ ...cut, rows: 5, cols: 5 }, cut.squares!)).map(name)).toEqual(["b2"]);
  });
  test("a Juggernaut's second half skips a gap", () => {
    const cut = cutSquares(d, [at("e4")], true);
    const done = writeSquare(cut.placements, 8, 8, at("d4"), "J", "w", false, goneAt(cut))!;
    expect(done.placements.filter((p) => p.pieceId === "J").map(name).sort()).toEqual(["c4", "d4"]);
  });
  test("a piece isn't copied to a square that was cut out", () => {
    const cut = cutSquares(d, [mirrorSquare(at("c3"), 8, 8)], true);
    const done = writeSquare(cut.placements, 8, 8, at("c3"), "N", "w", true, goneAt(cut))!;
    expect(done.placements.filter((p) => p.pieceId === "N").map(name)).toEqual(["c3"]);
  });
  test("the maker hears it when somebody can't move", () => {
    expect(startProblem(d)).toBeNull();
    expect(startProblem(board("wKa1 bKh8", "a2 b1 b2"))).toContain("White has no move");
    expect(startProblem(board("wKa1 bKh8", "g8 g7 h7"))).toContain("Black can't move");
    expect(validateDesign(board("wKa1 bKh8 wPc6", "c7 c8"), buildRegistry([]))).toContain("last square ahead");
    for (const g of BUILTIN_GAMES) expect(startProblem(g.build())).toBeNull();
  });
  test("the guide says it", () => {
    expect(rulesInWords(cutSquares(d, [at("d4")], true)).join(" ")).toContain("cut out of this board");
    expect(rulesInWords(d).join(" ")).not.toContain("cut out");
  });
});

describe("what is saved and sent", () => {
  const d = board("wKe1 bKe8 wRa1 bRa8");
  const cut = cutSquares(d, [at("d4")], true);
  test("a shape makes it another game", () => {
    expect(designKey(cut)).not.toBe(designKey(d));
    expect(draftId(cut)).not.toBe(draftId(d));
    expect(boardCode(cut)).not.toBe(boardCode(d));
  });
  test("it survives being saved", () => {
    const again = JSON.parse(JSON.stringify(cut)) as Design;
    expect(initialStateFromDesign(again).board[3][3]).toBeUndefined();
    expect(designKey(again)).toBe(designKey(cut));
  });
  test("online games accept shapes and sizes up to the largest, and nothing odd", () => {
    expect(designProblem(cut)).toBeNull();
    const big = { ...board("wKa1 bKp16 wRb1 bRo16", "h8 h9", MAX_SIDE, MAX_SIDE) };
    expect(designProblem(big)).toBeNull();
    expect(designProblem({ ...big, rows: MAX_SIDE + 1 })).toBe("This board size isn't supported.");
    for (const squares of ["x", [{ r: 99, c: 0, is: "gone" }], [{ r: 0.5, c: 0, is: "gone" }], [{ r: 0, c: 0, is: "lava" }], [null]])
      expect(squaresProblem({ rows: 8, cols: 8, squares } as never)).not.toBeNull();
  });
  test("the online referee knows the gaps", () => {
    const shape = board("wKe1 bKe8 wRa1 bRa8 wPh2 bPh7", "a4");
    const play = (to: string) => refereeMove(shape, [], { from: at("a1"), to: at(to) } as never, "w").ok;
    const legal = legalMovesFrom(initialStateFromDesign(shape), at("a1")).map((m) => name(m.to)).sort();
    expect(legal).toEqual(["a2", "a3", "b1", "c1", "d1"]);
    expect(play("a3")).toBe(true);
    expect(play("a4")).toBe(false);
    expect(play("a8")).toBe(false);
  });
});

describe("starting layouts on bigger boards", () => {
  test("every one of them can be played, up to the largest size", () => {
    for (const p of PRESETS) for (const [rows, cols] of [[12, 12], [13, 13], [16, 12], [12, 16], [16, 16]]) {
      const placements = p.build(rows, cols);
      if (!placements.length) continue;
      const d: Design = { rows, cols, placements, reserves: { w: {}, b: {} }, customPieces: [] };
      expect(`${p.id} ${rows}×${cols} ${validateDesign(d, buildRegistry([]))} ${startProblem(d)}`).toBe(`${p.id} ${rows}×${cols} null null`);
      expect(new Set(placements.map((x) => `${x.r},${x.c}`)).size).toBe(placements.length);
    }
  });
});

describe("the computer player", () => {
  test("plays on the largest board and on an odd shape", () => {
    const ring = board("wKa1 wRb1 wQc1 wPa2 wPb2 bKj10 bRi10 bQh10 bPj9 bPi9", "e5 f5 e6 f6 d5 g5", 10, 10);
    const back = "RNBQWADKADWQBNR".split("");
    const files = "abcdefghijklmnop";
    const big = board([...back.flatMap((p, i) => [`w${p}${files[i]}1`, `b${p}${files[i]}16`]), ...[...files].flatMap((f) => [`wP${f}2`, `bP${f}15`])].join(" "), "h8 i8 h9 i9", 16, 16);
    for (const d of [ring, big]) {
      let s = initialStateFromDesign(d);
      for (let ply = 0; ply < 6 && gameStatus(s).kind === "playing"; ply++) {
        const legal = allLegalMoves(s);
        const m = chooseMove(s, "easy") as Move | null;
        expect(m).not.toBeNull();
        expect(legal.some((x) => name(x.to) === name(m!.to) && (!x.from || name(x.from) === name(m!.from!)))).toBe(true);
        s = applyMove(s, m!);
      }
    }
    expect(applyMoveToState).toBeDefined();
  });
});

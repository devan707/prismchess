import { expect, test } from "bun:test";
import { lessonFor, lessonMove, lessonState, PIECE_LESSONS } from "@/game/lessons";
import { BUILTIN_GAMES } from "@/game/library";
import { validateDesign } from "@/game/design";
import { buildRegistry } from "@/game/pieces";
import { allLegalMoves } from "@/game/moves";
import { applyMove, gameStatus, initialStateFromDesign } from "@/game/rules";
import { NORMAL_MOVES } from "@/game/templates";
import { FIRST_LOOKS, firstBoard, firstGame, gameNameOf, newFirstPiece, pieceDef } from "@/lib/first-piece";

test("every lesson can be done, and does what it says", () => {
  for (const l of Object.values(PIECE_LESSONS)) {
    const s = lessonState(l.board);
    const m = lessonMove(s, l.board);
    expect(m).not.toBeNull();
    const after = applyMove(s, m!);
    const target = after.board[l.board.to.r][l.board.to.c];
    const [, id] = l.board.pieces.find(([, , r, c]) => r === l.board.from.r && c === l.board.from.c)!;
    if (id === "A") {
      expect(after.board[l.board.from.r][l.board.from.c]?.id).toBe("A"); // it shot, and stayed
      expect(target).toBeNull();
    } else expect(target).toMatchObject({ id: id === "S" ? "D" : id, color: "w" });
  }
});

test("pairs move, take and go together", () => {
  const play = (id: string) => {
    const b = PIECE_LESSONS[id].board, s = lessonState(b);
    const after = applyMove(s, lessonMove(s, b)!);
    return after.board.flatMap((row, r) => row.flatMap((p, c) => (p ? [`${p.color}${p.id}${r}${c}`] : []))).sort();
  };
  expect(play("E")).toEqual(["wE20", "wE25"]);
  expect(play("V")).toEqual(["wV31", "wV34"]);
  expect(play("pair")).toEqual(["wB34"]);
});

test("the square to tap has an empty one above it, where \"Tap\" stands", () => {
  for (const b of [...Object.values(PIECE_LESSONS).map((l) => l.board), firstBoard(newFirstPiece())]) {
    expect(b.to.r + 1).toBeLessThan(b.rows);
    expect(b.pieces.some(([, , r, c]) => r === b.to.r + 1 && c === b.to.c)).toBe(false);
  }
});

test("a game's lesson is about pieces it has", () => {
  const with_ = BUILTIN_GAMES.filter((g) => lessonFor(`builtin:${g.id}`));
  expect(with_.map((g) => g.id)).toEqual(["menagerie-8", "house-of-mirrors-8"]);
  for (const g of with_) {
    const here = new Set(g.build().placements.map((p) => p.pieceId));
    for (const l of lessonFor(`builtin:${g.id}`)!) for (const [, id] of l.board.pieces) expect(here.has(id)).toBe(true);
  }
});

test("only the Bishop's moves get the first piece to the pawn", () => {
  const f = newFirstPiece();
  const reaches = (options: typeof f.options) => {
    const p = { ...f, options };
    return !!lessonMove(lessonState(firstBoard(p), [pieceDef(p)]), firstBoard(p));
  };
  expect(reaches(f.options)).toBe(false);
  for (const id of ["K", "R", "B"]) expect(reaches([...f.options, ...NORMAL_MOVES[id]])).toBe(id === "B");
});

test("the first game is a real game with the new piece on both sides", () => {
  const f = { ...newFirstPiece(), options: [...NORMAL_MOVES.N, ...NORMAL_MOVES.B], name: "Teapot" };
  const { design } = firstGame(f);
  expect(gameNameOf(f)).toBe("Teapot Chess");
  expect(validateDesign(design, buildRegistry(design.customPieces))).toBeFalsy();
  expect(design.placements.filter((p) => p.pieceId === f.id).map((p) => p.color).sort()).toEqual(["b", "b", "w", "w"]);
  expect(design.placements.some((p) => p.pieceId === "N")).toBe(false);
  const s = initialStateFromDesign(design);
  expect(gameStatus(s).kind).toBe("playing");
  expect(allLegalMoves(s).length).toBe(20);
});

test("the first looks are in the gallery", async () => {
  const { existsSync } = await import("node:fs");
  for (const [id] of FIRST_LOOKS) expect(existsSync(`src/assets/looks/${id}_white.webp`)).toBe(true);
});

import { expect, test } from "bun:test";
import { lessonFor, lessonMove, lessonState, PIECE_LESSONS, roundAt, roundMove } from "@/game/lessons";
import { BUILTIN_GAMES } from "@/game/library";
import { validateDesign } from "@/game/design";
import { buildRegistry } from "@/game/pieces";
import { allLegalMoves } from "@/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, positionKey } from "@/game/rules";
import type { GameState } from "@/game/types";
import { NORMAL_MOVES } from "@/game/templates";
import { FIRST_LOOKS, firstBoard, firstGame, gameNameOf, newFirstPiece, pieceDef } from "@/lib/first-piece";

const standing = (s: GameState) => s.board.flatMap((row, r) => row.flatMap((p, c) => (p ? [`${p.color}${p.id}${r}${c}`] : []))).sort();

test("every lesson can be done, and does what it says", () => {
  const end: Record<string, string[]> = {
    A: ["wA11", "wS22"], // it shot, and stayed
    Z: ["bS22", "wZ32"],
    S: ["wD23"],
    J: ["wJ31", "wJ32"],
    H: ["wH23"],
    M: ["wD22", "wM11"],
    Y: ["bQ22", "wY23"],
    E: ["wE20", "wE25"],
    V: ["wV31", "wV34"],
    pair: ["wB34"],
  };
  expect(Object.keys(end).sort()).toEqual(Object.keys(PIECE_LESSONS).sort());
  for (const [id, l] of Object.entries(PIECE_LESSONS)) {
    let s = lessonState(l.board);
    s = applyMove(s, lessonMove(s, l.board)!);
    expect(!!s.pendingHand).toBe(!!l.board.then);
    if (l.board.then) s = applyMove(s, lessonMove(s, l.board)!);
    expect([id, standing(s)]).toEqual([id, end[id].sort()]);
  }
});

test("every mini round can be won, and only says it can't when it can't", () => {
  for (const [id, l] of Object.entries(PIECE_LESSONS)) {
    if (!l.round) continue;
    const start = lessonState(l.round.board);
    const own = start.board[l.round.board.from.r][l.round.board.from.c];
    expect(own).toMatchObject({ id: id === "Y" ? "Q" : id, color: "w" });
    // Every place the piece in the round can get to. The Necromancer's gets too big to walk through whole.
    const key = (s: GameState) => positionKey(s) + JSON.stringify(s.pendingHand ?? null);
    const next = (s: GameState) => allLegalMoves(s).flatMap((m) => roundMove(s, m.from!, m.to) ?? []);
    const seen = new Map([[key(start), start]]), before = new Map<string, string[]>();
    const queue = [start];
    let won = "";
    for (let i = 0; i < queue.length && !(won && id === "M"); i++) {
      const s = queue[i], at = roundAt(s);
      if (at.left === 0) { won ||= key(s); continue; }
      if (at.lost) continue;
      for (const n of next(s)) {
        const k = key(n);
        before.set(k, [...(before.get(k) ?? []), key(s)]);
        if (!seen.has(k)) { seen.set(k, n); queue.push(n); }
      }
    }
    expect([id, !!won]).toEqual([id, true]);
    if (id === "M") continue;
    // Walk back from every win: whatever isn't reached that way must say it is lost, and nothing else may.
    const winnable = new Set([...seen].filter(([, s]) => roundAt(s).left === 0).map(([k]) => k));
    for (const k of winnable) for (const b of before.get(k) ?? []) winnable.add(b);
    for (const [k, s] of seen) expect([id, standing(s), roundAt(s).lost]).toEqual([id, standing(s), !winnable.has(k)]);
    expect([...seen.values()].some((s) => roundAt(s).lost)).toBe(!!l.round.lostTitle);
  }
});

test("the square to tap has an empty one above it, where \"Tap\" stands", () => {
  for (const b of [...Object.values(PIECE_LESSONS).map((l) => l.board), firstBoard(newFirstPiece())]) {
    for (const to of "then" in b && b.then ? [b.to, b.then] : [b.to]) {
      expect(to.r + 1).toBeLessThan(b.rows);
      expect(b.pieces.some(([, , r, c]) => r === to.r + 1 && c === to.c)).toBe(false);
    }
  }
});

test("a game's lesson is about pieces it has", () => {
  const with_ = BUILTIN_GAMES.filter((g) => lessonFor(`builtin:${g.id}`));
  expect(with_.map((g) => g.id)).toEqual(["menagerie-8", "grand-menagerie-12", "house-of-mirrors-8"]);
  for (const g of with_) {
    const here = new Set(g.build().placements.map((p) => p.pieceId));
    for (const l of lessonFor(`builtin:${g.id}`)!) {
      for (const b of [l.board, ...(l.round ? [l.round.board] : [])]) {
        for (const [, id] of [...b.pieces, ...(b.fallen ?? [])]) expect(here.has(id)).toBe(true);
      }
    }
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

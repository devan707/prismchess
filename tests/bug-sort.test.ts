import { expect, test } from "bun:test";
import { build, line } from "@/game/sentences";
import { initialStateFromDesign } from "@/game/rules";
import type { Design, PieceDef } from "@/game/types";
import { canSortAsk, nextUnsorted } from "@/lib/ability-sort";
import {
  BUG_FIXED,
  BUG_FLIPPED,
  BUG_HAS_IT,
  BUG_PASSED,
  bugCloseReady,
  bugFixedReply,
  lookAtBug,
  sortBug,
  statusAfterBug,
} from "@/lib/bug-sort";

const piece = (id: string, name: string, lines: Parameters<typeof build>[0]): PieceDef => ({
  id,
  name,
  glyph: "x",
  facesForward: true,
  ...build(lines, false),
});

const jumpingQueen = piece("u:guard", "Guard", [line("own", { far: "any", jump: "yes" })]);
const stepper = piece("u:step", "Stepper", [line("own")]);

function jumpingGame(): Design {
  return {
    rows: 8,
    cols: 8,
    reserves: { w: {}, b: {} },
    customPieces: [jumpingQueen],
    placements: [
      { r: 0, c: 4, pieceId: "K", color: "w" },
      { r: 7, c: 4, pieceId: "K", color: "b" },
      { r: 0, c: 3, pieceId: "u:guard", color: "w" },
      { r: 7, c: 3, pieceId: "Q", color: "b" },
      { r: 1, c: 0, pieceId: "P", color: "w" },
      { r: 6, c: 0, pieceId: "P", color: "b" },
    ],
  };
}

function blockedStart(): Design {
  return {
    rows: 8,
    cols: 8,
    reserves: { w: {}, b: {} },
    customPieces: [stepper],
    placements: [
      { r: 0, c: 4, pieceId: "K", color: "w" },
      { r: 7, c: 4, pieceId: "K", color: "b" },
      { r: 0, c: 3, pieceId: "u:step", color: "w" },
      { r: 0, c: 2, pieceId: "R", color: "w" },
      { r: 1, c: 2, pieceId: "P", color: "w" },
      { r: 1, c: 3, pieceId: "P", color: "w" },
      { r: 1, c: 4, pieceId: "P", color: "w" },
      { r: 1, c: 0, pieceId: "P", color: "w" },
      { r: 6, c: 0, pieceId: "P", color: "b" },
      { r: 7, c: 3, pieceId: "Q", color: "b" },
    ],
  };
}

const flipBoard = (design: Design) => initialStateFromDesign(design).board.slice().reverse();

function classicStart(): Design {
  const back = ["R", "N", "B", "Q", "K", "B", "N", "R"] as const;
  return {
    rows: 8,
    cols: 8,
    reserves: { w: {}, b: {} },
    customPieces: [],
    placements: [
      ...back.map((pieceId, c) => ({ r: 0, c, pieceId, color: "w" as const })),
      ...Array.from({ length: 8 }, (_, c) => ({ r: 1, c, pieceId: "P", color: "w" as const })),
      ...Array.from({ length: 8 }, (_, c) => ({ r: 6, c, pieceId: "P", color: "b" as const })),
      ...back.map((pieceId, c) => ({ r: 7, c, pieceId, color: "b" as const })),
    ],
  };
}

test("the Blacksmith can read a bug report", () => {
  expect(canSortAsk({ kind: "bug", piece_id: null })).toBe(true);
  expect(canSortAsk({ kind: "bug", piece_id: "piece" })).toBe(true);
  expect(nextUnsorted([{ id: "bug", kind: "bug", piece_id: null }], () => false)?.id).toBe("bug");
});

test("a bug that is really an existing ability points to the card", () => {
  const sorted = sortBug({
    text: 'It needs to go anywhere on the map\nIn the game "A game", after 0 moves.',
    details: { design: jumpingGame(), moves: [] },
    open: [],
  });
  expect(sorted).toMatchObject({ do: "known", list: false, notify: false, say: BUG_HAS_IT });
  expect(sorted.say).toContain("Magic, Teleport, Anywhere");
  expect(sorted.say).toContain("Dragon flight");
  expect(sorted.say).toContain("tap Edit");
  expect(sorted.say).not.toContain("—");
  expect(statusAfterBug(sorted)).toBe("answered");
});

test("a flipped board where only knights can move explains the flip", () => {
  const design = classicStart();
  const details = { design, moves: [], board: flipBoard(design) };
  const look = lookAtBug(details, "My prices won't move");
  expect(look.readable).toBe(true);
  expect(look.flipped).toBe(true);
  expect(look.knightsOnly).toBe(true);
  const sorted = sortBug({
    text: "My prices won't move",
    details,
    open: [],
  });
  expect(sorted.do).toBe("explain");
  expect(sorted.say).toBe(BUG_FLIPPED);
  expect(sorted.say).toContain("flipped");
  expect(sorted.say).toContain("pawns could not move forward");
  expect(sorted.say).not.toContain("Pieces can move");
  expect(sorted.say.toLowerCase()).not.toContain("seems fine");
  expect(sorted.say).not.toContain("—");
  expect(sorted.say).not.toMatch(/\bPawn\b/);
  expect(statusAfterBug(sorted)).toBe("answered");
});

test("a bug that is a misunderstanding explains what happened", () => {
  const design = blockedStart();
  const details = { design, moves: [], board: flipBoard(design) };
  const look = lookAtBug(details, "Stepper cannot move");
  expect(look.readable).toBe(true);
  expect(look.piecesCanMove).toBe(true);
  expect(look.stuck).toMatchObject({ name: "Stepper", stepsOne: true, blockedByOwn: true });
  expect(look.flipped).toBe(true);
  const sorted = sortBug({
    text: 'Pieces cannot move. Stepper cannot move.\nIn the game "A game", after 0 moves.',
    details,
    open: [],
  });
  expect(sorted.do).toBe("explain");
  expect(sorted.say).toContain("Pieces can move");
  expect(sorted.say).toContain("own pieces are in the way");
  expect(sorted.say).toContain("only steps one square");
  expect(sorted.say).toContain("flipped");
  expect(sorted.say.toLowerCase()).not.toContain("seems fine");
  expect(sorted.say.toLowerCase()).not.toContain("looks fine");
  expect(sorted.say).not.toContain("—");
  expect(statusAfterBug(sorted)).toBe("answered");
});

test("a real bug is passed to a person and stays waiting", () => {
  const sorted = sortBug({
    text: "The rook vanished after I moved it.",
    details: { design: jumpingGame(), moves: [{ from: { r: 9, c: 9 }, to: { r: 9, c: 8 } }] },
    open: [],
  });
  expect(sorted).toMatchObject({ do: "person", list: false, notify: true, say: BUG_PASSED });
  expect(sorted.say).toContain("person");
  expect(statusAfterBug(sorted)).toBe("pending");
});

test("the fixed note waits for staff okay", () => {
  const note = bugFixedReply();
  expect(note).toEqual({ body: BUG_FIXED, status: "waiting" });
  expect(note.body).toContain("fixed");
  expect(note.body).not.toContain("—");
  expect(bugCloseReady({ kind: "bug", status: "answered", list_told_at: null })).toBe(true);
  expect(bugCloseReady({ kind: "bug", status: "pending", list_told_at: null })).toBe(false);
  expect(
    bugCloseReady({ kind: "bug", status: "answered", list_told_at: "2026-12-31T00:00:00Z" }),
  ).toBe(false);
});

test("the same bug stays one item", () => {
  const sorted = sortBug({
    text: "The rook vanished after I moved it.",
    details: null,
    open: [
      {
        id: "one",
        note: "The rook vanished after I moved it.",
        asked: "The rook vanished after I moved it.",
      },
    ],
    self: "two",
  });
  expect(sorted.do).toBe("same");
  expect(statusAfterBug(sorted)).toBe("answered");
});

test("nonsense is declined with a reason", () => {
  const sorted = sortBug({ text: "make it a sandwich", details: null, open: [] });
  expect(sorted.do).toBe("no_fit");
  expect(sorted.say).toContain("doesn't fit how pieces work");
  expect(statusAfterBug(sorted)).toBe("declined");
});

import { expect, test } from "bun:test";
import { allLegalMoves, legalMovesFrom } from "@/game/moves";
import { applyMove, gameStatus, initialStateFromDesign } from "@/game/rules";
import { outcomeOf, refereeMove } from "@/lib/match-rules";
import { Thinker, levelFor } from "@/game/ai/think";
import type { Color, Design, GameState, Move, PieceDef } from "@/game/types";

/** White at the bottom, as on screen. Capitals are White. */
function design(rows: string[], customPieces: PieceDef[] = []): Design {
  const placements: Design["placements"] = [];
  rows.forEach((line, i) =>
    [...line].forEach((ch, c) => {
      if (ch === ".") return;
      const id = ch === "1" ? "u:guard" : ch.toUpperCase();
      placements.push({ r: rows.length - 1 - i, c, pieceId: id, color: ch === ch.toUpperCase() ? "w" : "b" });
    }),
  );
  return { rows: rows.length, cols: rows[0].length, placements, reserves: { w: {}, b: {} }, customPieces };
}
const start = (rows: string[]) => initialStateFromDesign(design(rows));
/** An 8x8 board from its top row and its bottom rows, with nothing in between. */
const square = (top: string, ...bottom: string[]) =>
  [top, ...Array(7 - bottom.length).fill("........"), ...bottom];
const sq = (name: string) => ({ r: Number(name.slice(1)) - 1, c: name.charCodeAt(0) - 97 });
const castles = (s: GameState, from: string) =>
  legalMovesFrom(s, sq(from)).filter((m) => m.kind === "castle" || m.kind === "juggCastle");
function play(s: GameState, ...moves: string[]): GameState {
  for (const m of moves) {
    const [a, b] = m.split("-").map(sq);
    const found = legalMovesFrom(s, a).find((x) => x.to.r === b.r && x.to.c === b.c);
    if (!found) throw new Error(`${m} isn't legal`);
    s = applyMove(s, found);
  }
  return s;
}

// ── Castling ──────────────────────────────────────────────────────────────

test("a king can't castle with a rook standing right beside it", () => {
  expect(castles(start(["....k.", "......", "......", "......", "......", "....KR"]), "e1")).toEqual([]);
  expect(castles(start(square("....k...", "...RKR..")), "e1")).toEqual([]);
});

test("a board where that used to break the game plays on", () => {
  // Wider than tall, with the king one square from the edge.
  const s = start(["R.......", "K......k", "........", "........", "........"]);
  expect(() => allLegalMoves(s)).not.toThrow();
  expect(castles(s, "a4")).toEqual([]);
});

test("ordinary castling still works on both sides", () => {
  const s = start(["r...k..r", "pppppppp", "........", "........", "........", "........", "PPPPPPPP", "R...K..R"]);
  expect(castles(s, "e1").map((m) => m.to.c).sort()).toEqual([2, 6]);
  const after = applyMove(s, castles(s, "e1").find((m) => m.to.c === 6)!);
  expect(after.board[0][6]?.id).toBe("K");
  expect(after.board[0][5]?.id).toBe("R");
  expect(castles(after, "e8").length).toBe(2);
});

test("a king can't castle through or onto a square that a pawn attacks", () => {
  // The pawn on e2 attacks f1, on the way. The one on h2 attacks g1, at the end.
  expect(castles(start(square("....k...", "....K..R")), "e1").length).toBe(1);
  expect(castles(start(square("....k...", "....p...", "....K..R")), "e1")).toEqual([]);
  expect(castles(start(square("....k...", ".......p", "....K..R")), "e1")).toEqual([]);
});

test("a pawn that attacks other squares doesn't stop castling", () => {
  // The pawn on b2 takes on a1 and c1, far from the king's side.
  expect(castles(start(square("....k...", ".p......", "....K..R")), "e1").length).toBe(1);
  // The pawn on b3 can only reach b2, and the king never sets foot there.
  expect(castles(start(square("....k...", ".p......", "........", "R...K...")), "e1").length).toBe(1);
});

test("a king can't castle past a dragon that would burn it", () => {
  expect(castles(start(square("....k...", ".......d", "........", "....K..R")), "e1")).toEqual([]);
});

test("the Juggernaut castle follows the same safety rules", () => {
  expect(castles(start(square("....k...", "....K.JJ")), "e1").length).toBe(1);
  expect(castles(start(square("....k...", "....p...", "....K.JJ")), "e1")).toEqual([]);
});

// ── The Prism can't be taken ──────────────────────────────────────────────

test("no piece can take a Prism, by sliding, leaping, shooting or with a power", () => {
  for (const piece of "QRBNDAWZHGLMSPT") {
    // A ring of enemy and friendly Prisms around the piece, near and far.
    const s = start(["y.y.y.y", ".......", "y.yyy.y", "..y" + piece + "y..", "y.yyy.y", ".......", "y.yKy.k"]);
    for (const m of allLegalMoves(s)) {
      const hit = s.board[m.to.r][m.to.c];
      expect(hit && s.registry[hit.id]?.special === "prism" ? piece : null).toBeNull();
    }
  }
});

test("a slide stops in front of a Prism", () => {
  const s = start(["....k", ".....", "R..y.", ".....", "K...."]);
  const reach = legalMovesFrom(s, sq("a3")).filter((m) => m.to.r === 2).map((m) => m.to.c);
  expect(reach.sort()).toEqual([1, 2]);
});

test("a barricade can still be broken", () => {
  const s = start(["....k", ".....", "R..x.", ".....", "K...."]);
  expect(legalMovesFrom(s, sq("a3")).some((m) => m.to.c === 3 && m.captured?.id === "X")).toBe(true);
});

// ── Draws ─────────────────────────────────────────────────────────────────

const shuffle = ["a1-a2", "h8-h7", "a2-a1", "h7-h8"];
const rooks = ["...r...k", "........", "........", "........", "........", "........", "........", "K...R..."];

test("the third time the same position comes up, the game is a draw", () => {
  let s = play(start(square(".......k", "...P....", "K.......")), ...shuffle);
  expect(gameStatus(s).kind).toBe("playing");
  s = play(s, ...shuffle.slice(0, 3));
  expect(gameStatus(s).kind).toBe("playing");
  expect(gameStatus(play(s, shuffle[3]))).toEqual({ kind: "draw", reason: "repetition" });
});

test("giving up castling makes it a different position", () => {
  // Both kings could castle at the start, so the first time round isn't counted.
  const s = play(start(rooks), ...shuffle, ...shuffle, shuffle[0]);
  expect(gameStatus(s).kind).toBe("playing");
  expect(gameStatus(play(s, shuffle[1]))).toEqual({ kind: "draw", reason: "repetition" });
});

test("a position with someone else to move doesn't count as the same", () => {
  const s = play(start(rooks), "a1-a2", "h8-h7", "a2-b1", "h7-h8", "b1-a1", "h8-h7", "a1-a2", "h7-h8");
  expect(gameStatus(s).kind).toBe("playing");
});

test("two bare kings are a draw, and one more piece is not", () => {
  expect(gameStatus(start(["..k", "...", "K.."]))).toEqual({ kind: "draw", reason: "bare-kings" });
  expect(gameStatus(start(["..k.", "....", "y...", "K..."]))).toEqual({ kind: "draw", reason: "bare-kings" });
  expect(gameStatus(start(["..k.", "....", "....", "KP.."])).kind).toBe("playing");
  // A Regent can win on its own, and so can a king with pieces to drop.
  expect(gameStatus(start(["..k.", "....", "....", "G..."])).kind).toBe("playing");
  const d = design(["..k.", "....", "....", "K..."]);
  d.reserves.w = { Q: 1 };
  expect(gameStatus(initialStateFromDesign(d)).kind).toBe("playing");
});

test("a last capture that leaves two kings ends an online game as a draw", () => {
  const d = design(["k...", "....", "....", "..rK"]);
  const mv = { from: sq("d1"), to: sq("c1"), piece: { id: "K", color: "w" } } as Move;
  // Kd1 takes the rook beside it.
  const res = refereeMove(d, [], { ...mv, captured: { id: "R", color: "b" } }, "w");
  expect(res.ok).toBe(true);
  if (res.ok) expect(outcomeOf(res.status)).toEqual({ result: "draw", reason: "bare_kings" });
});

test("a repeated position ends an online game as a draw", () => {
  let s = start(rooks);
  const moves: Move[] = [];
  for (const m of [...shuffle, ...shuffle, shuffle[0]]) {
    s = play(s, m);
    moves.push(s.history.at(-1)!);
  }
  const last = legalMovesFrom(s, sq("h8")).find((m) => m.to.r === 6 && m.to.c === 7)!;
  const res = refereeMove(design(rooks), moves, last, "b");
  expect(res.ok && outcomeOf(res.status)).toEqual({ result: "draw", reason: "repetition" });
});

test("an older game still opens after a move the rules no longer allow", () => {
  const s0 = start(square("....k...", "...RKR.."));
  const old: Move = { from: sq("e1"), to: sq("g1"), piece: { id: "K", color: "w" }, kind: "castle", rookFrom: sq("f1"), rookTo: sq("f1") };
  const s = applyMove(s0, old);
  expect(s.board[0][6]?.id).toBe("K");
  expect(gameStatus(s).kind).toBe("playing");
});

// ── The computer follows the same rules ───────────────────────────────────

function computer(s: GameState, level: "easy" | "medium" | "hard" = "hard") {
  return new Thinker().choose(s, { ...levelFor(s, level), ms: 300, random: 0, wobble: 0 })!.move!;
}

test("the computer won't repeat into a draw when it's winning, and will when it's losing", () => {
  // White to move, and Ka1 would bring the same position up for the third time.
  const lead = ["b1-a1", "h8-h7", "a1-a2", "h7-h8", "a2-a1", "h8-h7", "a1-a2", "h7-h8"];
  const ahead = play(start(square(".......k", "...RR...", ".K......")), ...lead);
  const behind = play(start([".......k", "..rr....", ...Array(4).fill("........"), ".......P", ".K......"]), ...lead);
  for (const s of [ahead, behind]) expect(gameStatus(play(s, "a2-a1")).kind).toBe("draw");
  expect(gameStatus(applyMove(ahead, computer(ahead))).kind).not.toBe("draw");
  expect(gameStatus(applyMove(behind, computer(behind))).kind).toBe("draw");
  // Easy is played by beginners. It lets them win instead of slipping away.
  for (let i = 0; i < 5; i++) expect(gameStatus(applyMove(behind, computer(behind, "easy"))).kind).not.toBe("draw");
});

const colors: Color[] = ["w", "b"];
test("the computer never picks a move the rulebook doesn't have", () => {
  for (const rows of [
    ["....k...", "........", "......p.", "....K..R"],
    ["r...kr..", "pppppppp", "........", "...y....", "........", "PPPPPPPP", "R...KR.."],
  ]) {
    let s = start(rows);
    for (let i = 0; i < 6 && gameStatus(s).kind === "playing"; i++) {
      const m = computer(s, "medium");
      expect(allLegalMoves(s)).toContainEqual(m);
      s = applyMove(s, m);
    }
    expect(colors).toContain(s.turn);
  }
});

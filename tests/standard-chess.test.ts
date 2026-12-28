import { chanceFromScore, gameAccuracy, moveAccuracy, rateMove } from "../src/game/chess/rating";
import { isPlainGain, isSacrifice } from "../src/game/chess/sacrifice";
import { reviewGame } from "../src/game/chess/review";
import { describe, expect, test } from "bun:test";
import { allLegalMoves } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, outcomeOf } from "../src/game/rules";
import { standardDesign } from "../src/game/standard";
import { BUILTIN_GAMES } from "../src/game/library";
import type { Board, Color, GameState } from "../src/game/types";
import { fromUci, toFen, toSan, toUci } from "../src/game/chess/notation";
import { canStillMate, nobodyCanMate } from "../src/game/chess/material";
import { newClock, pressClock, stopClock, timeLeft } from "../src/game/chess/clock";
import { parseInfo, Stockfish, type EngineWire } from "../src/game/chess/stockfish";
import { centipawns, CHESS_LEVELS, variantLevel } from "../src/game/chess/levels";
import { bookMoves, inBook } from "../src/game/chess/book";
import { chooseLikeAPerson, newTaste, type Habits } from "../src/game/chess/human";
import { answerDraw, chooseChessMove, questionFor, thinkingMs } from "../src/game/chess/opponent";
import { timeBudget, timeoutOutcome } from "../src/lib/match-rules";
import { formatClock, longTimeControl, shortTimeControl } from "../src/lib/time-control";

const start = () => initialStateFromDesign(standardDesign());
export function play(uci: string, from = start()): GameState {
  let s = from;
  for (const u of uci.split(" ").filter(Boolean)) {
    const m = fromUci(s, u);
    if (!m) throw new Error(`not legal: ${u} in ${toFen(s)}`);
    s = applyMove(s, m);
  }
  return s;
}
/** "Kc1 Bd2 kh8": capital letters are White. */
function board(text: string): Board {
  const b: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const t of text.split(" ")) {
    const color: Color = t[0] === t[0].toUpperCase() ? "w" : "b";
    b[Number(t[2]) - 1][t.charCodeAt(1) - 97] = { id: t[0].toUpperCase(), color };
  }
  return b;
}
const at = (text: string, turn: Color = "w"): GameState => ({ ...start(), board: board(text), turn });

describe("the rules know every normal move", () => {
  // The number of positions after n moves is a well-known check of a chess program.
  const count = (s: GameState, n: number): number =>
    n === 0 ? 1 : allLegalMoves(s).reduce((sum, m) => sum + (n === 1 ? 1 : count(applyMove(s, m), n - 1)), 0);
  test("20, 400 and 8902 positions from the start", () => {
    expect([1, 2, 3].map((n) => count(start(), n))).toEqual([20, 400, 8902]);
  });
  test("a position with castling, pins, en passant and promotion", () => {
    const s = play("e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 b7b5 a4b3 f8e7 d2d4 e5d4 e4e5 f6e4");
    expect(toFen(s)).toBe("r1bqk2r/2ppbppp/p1n5/1p2P3/3pn3/1B3N2/PPP2PPP/RNBQ1RK1 w kq - 1 9");
  });
});

describe("notation", () => {
  test("castling, taking, promoting, check and mate", () => {
    const names = (uci: string) => {
      let s = start();
      return uci.split(" ").map((u) => {
        const m = fromUci(s, u)!;
        const san = toSan(s, m);
        expect(toUci(m)).toBe(u);
        s = applyMove(s, m);
        return san;
      });
    };
    expect(names("e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7")).toEqual(["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"]);
    expect(names("g1f3 g8f6 g2g3 g7g6 f1g2 f8g7 e1g1 e8g8").slice(-2)).toEqual(["O-O", "O-O"]);
    expect(names("a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5 a7b8q").at(-1)).toBe("axb8=Q");
    expect(names("g1f3 a7a6 d2d3 a6a5 b1d2").at(-1)).toBe("Nbd2");
  });
  test("castling rights go when a rook moves or is taken", () => {
    expect(toFen(play("g1f3 a7a5 h1g1 a8a6")).split(" ")[2]).toBe("Qk");
  });
});

describe("draws in normal chess", () => {
  test("not enough pieces to checkmate", () => {
    for (const t of ["Ka1 kh8", "Ka1 Nc3 kh8", "Ka1 kh8 bc8", "Ka1 Bc1 kh8 bf8", "Ka1 Bc1 Bd2 kh8"])
      expect([t, nobodyCanMate(board(t))]).toEqual([t, true]);
    for (const t of ["Ka1 Pa2 kh8", "Ka1 Rc3 kh8", "Ka1 Bc1 kh8 bc8", "Ka1 Nc3 Nd3 kh8", "Ka1 Nc3 kh8 nb8", "Ka1 Bc1 kh8 nb8"])
      expect([t, nobodyCanMate(board(t))]).toEqual([t, false]);
    expect(gameStatus(at("Ka1 Nc3 kh8"))).toEqual({ kind: "draw", reason: "insufficient-material" });
    expect(outcomeOf(gameStatus(at("Ka1 Nc3 kh8")))).toEqual({ result: "draw", reason: "insufficient_material" });
    expect(gameStatus(at("Ka1 Rc3 kh8")).kind).toBe("playing");
  });
  test("50 moves each without a capture or a pawn move", () => {
    const s = { ...at("Ka1 Rc3 kh8"), quietPlies: 98 };
    const one = applyMove(s, fromUci(s, "c3c4")!);
    expect(gameStatus(one).kind).toBe("playing");
    const two = applyMove(one, fromUci(one, "h8g8")!);
    expect(gameStatus(two)).toEqual({ kind: "draw", reason: "fifty-moves" });
    expect(play("g1f3 g8f6").quietPlies).toBe(2);
    expect(play("g1f3 g8f6 e2e4").quietPlies).toBe(0);
  });
  test("checkmate on the last move still wins", () => {
    const s = { ...at("Kg6 Ra1 kh8"), quietPlies: 99 };
    expect(gameStatus(applyMove(s, fromUci(s, "a1a8")!)).kind).toBe("checkmate");
  });
  test("other variants keep their own rules", () => {
    for (const g of BUILTIN_GAMES) {
      const s = initialStateFromDesign(g.build());
      expect([g.id, !!s.standard]).toEqual([g.id, g.id === "classic-8"]);
    }
    expect(gameStatus({ ...at("Ka1 Nc3 kh8"), standard: undefined }).kind).toBe("playing");
  });
  test("running out of time against a player who can't checkmate", () => {
    expect(canStillMate(board("Ka1 Qb2 kh8"), "b")).toBe(false);
    expect(canStillMate(board("Ka1 Qb2 kh8 ph7"), "b")).toBe(true);
    expect(canStillMate(board("Ka1 Qb2 kh8 nh7"), "b")).toBe(false);
    expect(canStillMate(board("Ka1 Pb2 kh8 nh7"), "b")).toBe(true);
    expect(canStillMate(board("Ka1 Rb2 kh8 bh7"), "b")).toBe(false);
  });
});

describe("the clock", () => {
  const rule = { minutes: 3, increment: 2 };
  test("White's first move is free, then time runs and bonus seconds are added", () => {
    let c = newClock(rule);
    expect(timeLeft(c, "w", 99_999)).toBe(180_000);
    c = pressClock(c, "w", rule, 1_000);
    expect(timeLeft(c, "b", 11_000)).toBe(170_000);
    c = pressClock(c, "b", rule, 11_000);
    expect([c.w, c.b, c.side]).toEqual([180_000, 172_000, "w"]);
    c = stopClock(c, 21_000);
    expect([c.w, timeLeft(c, "w", 999_999)]).toEqual([170_000, 170_000]);
  });
  test("a computer whose tab slept only pays for its thinking", () => {
    const c = pressClock(pressClock(newClock(rule), "w", rule, 0), "b", rule, 600_000, 1_500);
    expect(c.b).toBe(180_500);
  });
  test("never below zero, and shown in a way people can read", () => {
    const c = pressClock(newClock(rule), "w", rule, 0);
    expect(timeLeft(c, "b", 10_000_000)).toBe(0);
    expect([600_000, 59_999, 9_950, 0, 3_725_000, 200_000_000].map(formatClock)).toEqual(["10:00", "0:59", "0:09.9", "0:00", "1:02:05", "2d 7h"]);
  });
  test("time controls, for the server and in words", () => {
    expect(timeBudget("10min")).toEqual({ startMs: 600_000, bonusMs: 0, perMove: false });
    expect(timeBudget("3min+2s")).toEqual({ startMs: 180_000, bonusMs: 2_000, perMove: false });
    expect(timeBudget("3day")).toEqual({ startMs: 259_200_000, bonusMs: 0, perMove: true });
    for (const bad of ["0min", "10min+99s", "x"]) expect(timeBudget(bad)).toBeNull();
    expect([shortTimeControl("3min+2s"), shortTimeControl("3day"), longTimeControl("1min+5s")]).toEqual([
      "3 min + 2 s", "3 days a move", "1 minute each, plus 5 seconds for every move",
    ]);
  });
  test("the server's ruling when a clock runs out", () => {
    const d = standardDesign();
    expect(timeoutOutcome(d, [], "w")).toEqual({ result: "b", reason: "timeout" });
    // Every Black piece but the king is gone.
    const bare = { ...d, placements: d.placements.filter((p) => p.color === "w" || p.pieceId === "K") };
    expect(timeoutOutcome(bare, [], "w")).toEqual({ result: "b", reason: "timeout" }); // not the normal start, so not normal chess
  });
});

describe("Stockfish as the opponent", () => {
  test("reads the engine's lines", () => {
    expect(parseInfo("info depth 9 seldepth 12 multipv 2 score mate -3 nodes 5 nps 9 time 1 pv e7e8q d7e8")).toEqual({
      rank: 2, depth: 9, score: { mate: -3 }, move: "e7e8q", pv: ["e7e8q", "d7e8"],
    });
    expect(parseInfo("info depth 9 score cp 12 upperbound nodes 5 pv e2e4")).toBeNull();
    expect(parseInfo("info string hello")).toBeNull();
  });

  /** Answers like the engine, with two moves to choose from. */
  function pretend(answers: string[]): { wire: EngineWire; sent: string[] } {
    let hear: (l: string) => void = () => {};
    const sent: string[] = [];
    return {
      sent,
      wire: {
        onLine: (f) => (hear = f),
        close() {},
        send(l) {
          sent.push(l);
          queueMicrotask(() => {
            if (l === "uci") hear("uciok");
            else if (l === "isready") hear("readyok");
            else if (l.startsWith("go")) for (const a of answers) hear(a);
          });
        },
      },
    };
  }
  test("asks for the right position and plays the answer", async () => {
    const p = pretend(["info depth 5 multipv 1 score cp 30 pv g8f6", "bestmove g8f6"]);
    const e = new Stockfish(p.wire);
    await e.start();
    const move = await chooseChessMove(e, play("e2e4"), "hard");
    expect(toUci(move!)).toBe("g8f6");
    expect(p.sent).toContain("position startpos moves e2e4");
    expect(p.sent).toContain("setoption name UCI_LimitStrength value true");
    await chooseChessMove(e, play("e2e4"), "master");
    expect(p.sent).toContain("setoption name UCI_LimitStrength value false");
  });
  test("a stopped search is not a move", async () => {
    const p = pretend(["bestmove g8f6"]);
    const e = new Stockfish(p.wire);
    await e.start();
    const stop = new AbortController();
    stop.abort();
    expect(e.ask({ moves: [] }, stop.signal)).rejects.toThrow("cancelled");
    expect((await e.ask({ moves: [] })).best).toBe("g8f6");
  });
  test("six levels, and variants keep three", () => {
    expect(CHESS_LEVELS.map((l) => l.name)).toEqual(["Beginner", "Easy", "Medium", "Hard", "Expert", "Master"]);
    expect(CHESS_LEVELS.map((l) => variantLevel(l.id))).toEqual(["easy", "easy", "medium", "hard", "hard", "hard"]);
  });
  test("scores put nearer checkmates first", () => {
    expect(centipawns({ mate: 2 })).toBeGreaterThan(centipawns({ mate: 5 }));
    expect(centipawns({ mate: -2 })).toBeLessThan(centipawns({ mate: -5 }));
  });
  test("never thinks its clock away", () => {
    expect(thinkingMs(1500)).toBe(1500);
    expect(thinkingMs(1500, { left: 600_000, increment: 0 })).toBe(1500);
    expect(thinkingMs(1500, { left: 8_000, increment: 0 })).toBe(200);
    expect(thinkingMs(1500, { left: 100, increment: 0 })).toBe(30);
    expect(questionFor(start(), CHESS_LEVELS[5]).lines).toBe(4);
  });
  test("takes a draw when it's losing or level, not when it's ahead or too early", () => {
    expect([answerDraw(-400, 10), answerDraw(0, 10), answerDraw(0, 60), answerDraw(120, 60)]).toEqual([
      "accept", "too-early", "accept", "decline",
    ]);
  });
});

describe("the lower levels choose like a person", () => {
  const dice = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  /** The engine's ranking at each depth: { e2e4: [score at depth 1, depth 2, ...] }. */
  const answer = (scores: Record<string, number[]>) => {
    const depths = Object.values(scores)[0].length;
    const at = (d: number) =>
      Object.entries(scores)
        .map(([move, cps]) => ({ move, score: { cp: cps[d - 1] }, depth: d, pv: [move] }))
        .sort((a, b) => b.score.cp - a.score.cp);
    return {
      best: at(depths)[0].move,
      lines: at(depths),
      looks: [[], ...Array.from({ length: depths }, (_, i) => at(i + 1))],
    };
  };
  const times = (s: GameState, a: ReturnType<typeof answer>, h: Habits, move: string) => {
    let n = 0;
    for (let i = 1; i <= 400; i++)
      if (chooseLikeAPerson(s, a, h, newTaste(dice(i * 7 + 1)), dice(i * 97 + 3))?.move === move)
        n++;
    return n / 400;
  };
  const steady: Habits = {
    sight: [[2, 1]],
    taste: 0.05,
    worst: 0.35,
    book: 0,
    alert: { depth: 2, pawns: 1 },
  };
  const s = play("e2e4 e7e5 g1f3 b8c6 a2a3 a7a6 h2h3 h7h6");

  test("falls for what goes wrong later, never for what goes wrong at once", () => {
    // f1c4 only fails at the third look. f1b5 already fails at the first.
    const a = answer({ f1e2: [0, 0, 0], f1c4: [60, 60, -120], f1b5: [-300, -300, -300] });
    expect(times(s, a, steady, "f1c4")).toBeGreaterThan(0.5);
    expect(times(s, a, steady, "f1b5")).toBe(0);
    expect(times(s, a, { ...steady, sight: [[3, 1]] }, "f1c4")).toBeLessThan(0.1);
  });
  test("a mistake that would throw the game away is thought over", () => {
    const a = answer({ f1e2: [0, 0, 0], f1c4: [60, 60, -900] });
    expect(times(s, a, steady, "f1c4")).toBe(0);
  });
  test("a beginner may not see that its knight is attacked", () => {
    // White's knight on f3 is attacked by the pawn on g4.
    const hit = play("e2e4 e7e5 g1f3 g7g5 a2a3 g5g4");
    const a = answer({
      f3e5: [60],
      b2b3: [-175],
      f3g1: [-40],
      a3a4: [-180],
      d2d3: [-160],
      h2h3: [-170],
    });
    const beginner: Habits = { sight: [[1, 1]], taste: 0.1, worst: 1, book: 0 };
    const saves = (h: Habits) => times(hit, a, h, "f3e5");
    expect(saves(beginner)).toBeGreaterThan(0.9);
    expect(saves({ ...beginner, overlooks: 1 })).toBeLessThan(0.95);
    // Hundreds of answers, which take a slow computer more than the usual five seconds.
  }, 20_000);
  test("the same taste all game, another one next game", () => {
    const [one, two] = [newTaste(dice(5)), newTaste(dice(6))];
    expect(one("N", 45)).toBe(one("N", 45));
    expect(one("N", 45)).not.toBe(two("N", 45));
  });
  test("the opening book knows positions, whatever the order of the moves", () => {
    expect(
      bookMoves([])
        .slice(0, 2)
        .map((b) => b.move),
    ).toEqual(["e2e4", "d2d4"]);
    expect(inBook("g1f3 d7d5 d2d4 g8f6 c2c4 e7e6".split(" "))).toBe(true);
    expect(inBook("e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7".split(" "))).toBe(true);
    expect(inBook("a2a4 h7h5 a1a3".split(" "))).toBe(false);
  });
  test("every book move is a legal move", () => {
    let seen = 0;
    const walk = (s: GameState, moves: string[]) => {
      for (const b of bookMoves(moves).slice(0, 3)) {
        const m = fromUci(s, b.move);
        if (!m) throw new Error(`${b.move} after ${moves.join(" ")}`);
        seen++;
        if (moves.length < 5) walk(applyMove(s, m), [...moves, b.move]);
      }
    };
    walk(start(), []);
    expect(seen).toBeGreaterThan(300);
  });
});

describe("the review", () => {
  const sanGame = (sans: string) => {
    let s = start();
    for (const san of sans.split(" ")) {
      const m = allLegalMoves(s).find((x) => toSan(s, x) === san);
      if (!m) throw new Error(`can't play ${san}`);
      s = applyMove(s, m);
    }
    return s;
  };
  test("words follow what the move cost", () => {
    const say = (played: number, more = {}) => rateMove({ best: 0.6, played, isBest: false, ...more });
    expect([0.59, 0.56, 0.52, 0.45, 0.3].map((p) => say(p))).toEqual([
      "excellent", "good", "inaccuracy", "mistake", "blunder",
    ]);
    expect(say(0.6, { isBest: true, second: 0.58 })).toBe("best");
    expect(say(0.6, { isBest: true, second: 0.3 })).toBe("great");
    expect(say(0.6, { isBest: true, second: 0.3, obvious: true })).toBe("best");
    expect(say(0.6, { isBest: true, sacrifice: true })).toBe("brilliant");
    expect(say(0.1, { forced: true })).toBe("best");
  });
  test("a book move, unless it gives away too much", () => {
    const say = (played: number) => rateMove({ best: 0.52, played, isBest: false, book: true });
    expect([say(0.5), say(0.45), say(0.35)]).toEqual(["book", "book", "mistake"]);
  });
  test("a miss: the other side slipped and it goes unpunished", () => {
    const say = (before: number | undefined, best: number, played: number) =>
      rateMove({ before, best, played, isBest: false });
    expect(say(0.5, 0.85, 0.5)).toBe("miss");
    expect(say(0.5, 0.85, 0.3)).toBe("blunder"); // worse than before the slip
    expect(say(0.85, 0.85, 0.5)).toBe("blunder"); // it was already winning
    expect(say(0.05, 0.4, 0.05)).toBe("blunder"); // there was still no win to miss
    expect(say(undefined, 0.85, 0.5)).toBe("blunder");
  });
  test("nobody sees a rating while a game against a person is running", async () => {
    const page = await Bun.file("src/routes/_authenticated/multiplayer.$matchId.tsx").text();
    expect(page).toContain('const canReview = standard && match.status === "finished"');
    expect(page.split("<GameReview").length).toBe(2);
    expect(page).toMatch(/\{canReview && \(\s*<GameReview/);
    expect(page).not.toMatch(
      /EvalBar|loadStockfish|reviewGame|chess\/(rating|human|stockfish|review)"/,
    );
  });
  test("accuracy runs from 0 to 100", () => {
    expect(moveAccuracy(0.6, 0.6)).toBe(100);
    expect(moveAccuracy(1, 0)).toBeLessThan(5);
    expect(gameAccuracy([0.5], [])).toBeNull();
    expect(chanceFromScore({ cp: 0 })).toBe(0.5);
    expect([chanceFromScore({ mate: 3 }), chanceFromScore({ mate: -3 })]).toEqual([1, 0]);
  });
  test("a real sacrifice, and a fair trade that isn't one", () => {
    const legal = sanGame("e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6");
    const takes = allLegalMoves(legal).find((m) => toSan(legal, m) === "Nxe5")!;
    expect(isSacrifice(legal, takes)).toBe(true);
    const gift = sanGame("e4 g6 Qh5");
    expect(isPlainGain(gift, allLegalMoves(gift).find((m) => toSan(gift, m) === "gxh5")!)).toBe(true);
    const trade = sanGame("e4 e5 Nf3 Nc6 Bb5 a6");
    expect(isSacrifice(trade, allLegalMoves(trade).find((m) => toSan(trade, m) === "Bxc6")!)).toBe(false);
  });
  test("goes through a whole game, and a checkmate ends it", async () => {
    // Always says level and prefers the first legal move.
    const history = sanGame("f3 e5 g4 Qh4#").history;
    let asked = 0;
    const engine = {
      ask: async ({ moves }: { moves: string[] }) => {
        asked++;
        let s = start();
        for (const u of moves) s = applyMove(s, fromUci(s, u)!);
        const best = toUci(allLegalMoves(s)[0]);
        return { best, lines: [{ move: best, score: { cp: 0 }, depth: 1, pv: [best] }] };
      },
    } as unknown as Stockfish;
    const steps: number[] = [];
    const r = await reviewGame(engine, history, { onProgress: (p) => steps.push(p.moves.length) });
    expect(steps).toEqual([1, 2, 3, 4]);
    expect(r.done).toBe(true);
    expect(r.moves.map((m) => m.san)).toEqual(["f3", "e5", "g4", "Qh4#"]);
    expect(r.standings[4]).toEqual({ chance: 0, score: { mate: 0 } });
    // The second time the answer is remembered.
    const before = asked;
    expect(await reviewGame(engine, history)).toBe(r);
    expect(asked).toBe(before);
  });
});

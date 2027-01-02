/**
 * What only our own pieces could do before, now in a player's own piece: the same as ours on the same board.
 */
import { expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { planMove } from "../src/fx/plan";
import { isChoice, moveFor } from "../src/game/choose";
import { allLegalMoves, inCheck, legalMovesFrom, powerMovesFrom } from "../src/game/moves";
import { PIECE_LIBRARY } from "../src/game/pieces";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import { build, line, linesOf, plainLine, problemWith, setPart, waysFrom } from "../src/game/sentences";
import { pieceLines } from "../src/game/explain";
import { makePiece } from "../src/lib/wizard-make";
import { OUR_LINES, oursIn } from "../src/game/ours";
import type { Design, GameState, PieceDef, Square } from "../src/game/types";
import type { Line } from "../src/game/sentences";

const made = (id: string, lines: Line[], structure = false): PieceDef => {
  const { __lines: _l, __rangedSource: _r, ...rules } = build(lines, structure) as ReturnType<typeof build> & { __lines?: unknown; __rangedSource?: unknown };
  return { id, name: id.slice(2), glyph: "o", description: "", ...rules } as PieceDef;
};
const game = (put: [string, "w" | "b", number, number][], defs: PieceDef[] = [], more: Partial<Design> = {}): GameState => initialStateFromDesign({
  rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: defs, placements: put.map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })), ...more,
} as Design);

test("a portal trades places with your own King, out of check too, and never with theirs", () => {
  const gate = (kings: boolean) => made("u:Gate", [line("carry", { who: "both", far: "anywhere", often: "1", ...(kings ? { kings: "yes" } : {}) }), line("stand", { from: "on" }), line("fall", { how: "any" })], true);
  for (const kings of [false, true]) {
    const s = game([["K", "w", 0, 0], ["u:Gate", "w", 5, 5], ["K", "b", 7, 7], ["R", "b", 0, 7], ["P", "w", 3, 3], ["N", "b", 6, 2]], [gate(kings)]);
    const to = powerMovesFrom(s, { r: 5, c: 5 }, 0).map((m) => `${m.to.r}${m.to.c}`).sort();
    // The rook gives check along the first row, so only what ends it is left: the rook going to the gate's square, or the King.
    expect(to).toEqual(kings ? ["00", "07"] : ["07"]);
    if (!kings) continue;
    const after = applyMove(s, powerMovesFrom(s, { r: 5, c: 5 }, 0).find((m) => m.to.c === 0)!);
    expect([after.board[5][5]?.id, after.board[0][0]?.id]).toEqual(["K", "u:Gate"]);
  }
  expect(pieceLines(gate(true))!.join(" ")).toContain("Its own King can trade places too.");
});
test("a wall that goes right in front of your own pieces goes where a Barricade does", () => {
  const wall = made("u:Wall", [line("block"), line("stand", { n: "2", spot: "front" }), line("fall")], true);
  expect(wall).toMatchObject({ defaultReserve: 2, inFront: true });
  const put: [string, "w" | "b", number, number][] = [["K", "w", 0, 4], ["K", "b", 7, 4], ["P", "w", 1, 0], ["N", "w", 3, 3], ["R", "b", 5, 5], ["P", "b", 4, 3]];
  const drops = (id: string) => allLegalMoves(game(put, [wall], { reserves: { w: { [id]: 1 }, b: {} } } as Partial<Design>)).filter((m) => m.kind === "drop").map((m) => `${m.to.r}${m.to.c}`).sort();
  expect(drops("u:Wall")).toEqual(drops("X"));
  expect(drops("u:Wall")).toEqual(["14", "20"]);
  expect(pieceLines(wall)!.join(" ")).toContain("right in front of one of your own pieces");
});

test("magic on all of them at once is one move, whichever of them is tapped", () => {
  const witch = made("u:Witch", [line("own", { far: "1" }), line("magic", { does: "freeze", far: "next", often: "0", many: "all" })]);
  const s = game([["K", "w", 0, 0], ["K", "b", 7, 7], ["u:Witch", "w", 3, 3], ["N", "b", 4, 4], ["R", "b", 4, 2], ["P", "b", 2, 3], ["Q", "b", 6, 3], ["B", "w", 3, 4]], [witch]);
  const moves = powerMovesFrom(s, { r: 3, c: 3 }, 0);
  expect(moves.length).toBe(1);
  for (const to of [{ r: 4, c: 4 }, { r: 4, c: 2 }, { r: 2, c: 3 }]) {
    const m = moveFor(s, { r: 3, c: 3 }, to, 0);
    if (!m || isChoice(m)) throw new Error("no move");
    const after = applyMove(s, m), frozen = after.board.flatMap((row) => row.flatMap((p) => (p?.frozen ? [p.id] : []))).sort();
    expect(frozen).toEqual(["N", "P", "R"]);
    expect(moveLine(after, after.history[0]).said).toBe("White Witch d4 freezes Pawn on d3, Rook on c5 and Knight on e5");
    expect(planMove(s, after)!.cues.length).toBeGreaterThan(2);
  }
  expect(moveFor(s, { r: 3, c: 3 }, { r: 6, c: 3 }, 0)).toBeNull();
  expect(pieceLines(witch)!.join(" ")).toContain("it can freeze every enemy next to it.");
});
test("a shield on everyone in reach is on the piece itself too", () => {
  const monk = made("u:Monk", [line("own", { far: "1" }), line("magic", { does: "shield", far: "next", often: "3", many: "all" })]);
  const s = game([["K", "w", 0, 0], ["K", "b", 7, 7], ["u:Monk", "w", 3, 3], ["N", "w", 4, 4], ["R", "b", 4, 2], ["P", "w", 1, 7]], [monk]);
  s.board[3][3] = { ...s.board[3][3]!, wait: 0 };
  const after = applyMove(s, powerMovesFrom(s, { r: 3, c: 3 }, 0)[0]);
  expect(after.board.flatMap((row) => row.flatMap((p) => (p?.shield ? [p.id] : []))).sort()).toEqual(["N", "u:Monk"]);
  expect(moveLine(after, after.history[0]).said).toBe("White Monk d4 shields itself and Knight on e5");
});

// ── Takes every enemy in its way ───────────────────────────────────────────
const RUN = (v: Line["v"] = {}): Line => line("own", { far: "any", dir: "orth", jump: "run", ...v });
const ends = (s: GameState, r: number, c: number) => legalMovesFrom(s, { r, c }).filter((m) => !m.kind || m.kind === "run").map((m) => `${m.to.r}${m.to.c}${m.captured ? `x${[m.captured, ...(m.took ?? []).map((x) => x.piece)].map((p) => p.id).join("")}` : ""}`).sort();

test("a piece two squares wide runs forward over everything as our Juggernaut does", () => {
  const cart: PieceDef = { ...made("u:Cart", [RUN({ far: "5", dir: "fwd" }), line("body", { size: "wide" })]), facesForward: true };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let several = 0;
  for (let i = 0; i < 300; i++) {
    const c = 1 + Math.floor(rnd() * 5), r = Math.floor(rnd() * 5), put: [string, "w" | "b", number, number][] = [["K", "w", 0, 7], ["K", "b", 7, 7]];
    for (let y = r + 1; y < 8; y++) for (const x of [c, c + 1]) if (rnd() < 0.35) put.push([["N", "B", "R", "Q", "A", "P"][Math.floor(rnd() * 6)], rnd() < 0.8 ? "b" : "w", y, x]);
    const boards = (id: string, def: PieceDef[]) => {
      const s = game([[id, "w", r, c], [id, "w", r, c + 1], ...put], def);
      return legalMovesFrom(s, { r, c }).filter((m) => m.to.r > r && m.to.c === c).map((m) => {
        if (m.took || (m.juggTrampled?.length ?? 0) > 1) several++;
        return applyMove(s, m).board.map((row) => row.map((p) => (p ? `${p.color}${p.id === id ? "it" : p.id}` : ".")).join(" ")).join("/");
      }).sort();
    };
    expect(boards("u:Cart", [cart])).toEqual(boards("J", []));
  }
  expect(several).toBeGreaterThan(100);
});

test("it goes on through enemies and lands where it likes, and its own side, shields and armor stop it", () => {
  const bull = made("u:Bull", [RUN()]);
  const s = game([["K", "w", 0, 0], ["K", "b", 7, 0], ["u:Bull", "w", 2, 2], ["N", "b", 2, 4], ["R", "b", 2, 5], ["P", "w", 5, 2], ["B", "b", 4, 2]], [bull]);
  expect(ends(s, 2, 2)).toEqual(["02", "12", "20", "21", "23", "24xN", "25xNR", "26xNR", "27xNR", "32", "42xB"]);
  const after = applyMove(s, legalMovesFrom(s, { r: 2, c: 2 }).find((m) => m.to.r === 2 && m.to.c === 6)!);
  expect(after.board[2].map((p) => p?.id ?? null)).toEqual([null, null, null, null, null, null, "u:Bull", null]);
  expect(after.captured.w.map((p) => p.id)).toEqual(["N", "R"]);
  expect(moveLine(after, after.history[0]).said).toBe("White Bull c3 runs over Knight on e3 and Rook on f3, to g3");
  expect(planMove(s, after)!.cues.filter((x) => x.t === "ghost")).toHaveLength(2);
  // A shield further on is where it ends, and one that comes first it can't take at all.
  const shielded = (at: number) => ({ ...s, board: s.board.map((row) => row.map((p, c) => (p?.color === "b" && c === at && p.id !== "K" ? { ...p, shield: 2 } : p))) });
  expect(ends(shielded(5), 2, 2).filter((x) => x[0] === "2")).toEqual(["20", "21", "23", "24xN"]);
  expect(ends(shielded(4), 2, 2).filter((x) => x[0] === "2")).toEqual(["20", "21", "23"]);
  // Our Juggernaut's front is armor. From the side both halves go at once, and count once.
  const j = game([["K", "w", 0, 0], ["K", "b", 7, 0], ["u:Bull", "w", 2, 2], ["J", "b", 2, 4], ["J", "b", 2, 5], ["J", "b", 5, 2], ["J", "b", 5, 3]], [bull]);
  expect(ends(j, 2, 2)).toEqual(["02", "12", "20", "21", "23", "24xJ", "25xJ", "26xJ", "27xJ", "32", "42"]);
  expect(applyMove(j, legalMovesFrom(j, { r: 2, c: 2 }).find((m) => m.to.c === 7)!).captured.w.map((p) => p.id)).toEqual(["J", "J"]);
});

test("nobody can hide a King behind another piece from it", () => {
  const bull = made("u:Bull", [RUN()]);
  const s = game([["K", "w", 0, 0], ["K", "b", 6, 2], ["u:Bull", "w", 2, 2], ["N", "b", 4, 2], ["R", "b", 5, 7]], [bull]), black = { ...s, turn: "b" as const };
  expect(inCheck(black, "b")).toBe(true);
  // Going between doesn't help. Going away does, and so would taking it.
  expect(allLegalMoves(black).every((m) => m.piece.id === "K" && m.to.c !== 2)).toBe(true);
});

test("bringing back what fell, from either side, does what our Necromancer does", () => {
  const caller = made("u:Caller", [line("own"), line("place", { from: "any", at: "fell", what: "", far: "next", often: "1" })]);
  let seed = 5, raised = 0, turned = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = <T,>(of: T[]) => of[Math.floor(rnd() * of.length)];
  for (let i = 0; i < 50; i++) {
    const put: [string, "w" | "b", number, number][] = [["K", "w", 0, 4], ["K", "b", 7, 4]];
    for (let r = 1; r < 7; r++) for (let c = 0; c < 8; c++) if (!(r === 3 && c === 3) && rnd() < 0.5) put.push([any(["N", "B", "R", "Q", "A", "P", "D"]), rnd() < 0.5 ? "b" : "w", r, c]);
    // The same game with ours and with a player's, a few takes long.
    let ours = game([["M", "w", 3, 3], ...put]), theirs = game([["u:Caller", "w", 3, 3], ...put], [caller]);
    const same = (m: { from: unknown; to: unknown; promotion?: string }) => JSON.stringify([m.from, m.to, m.promotion]);
    for (let ply = 0; ply < 14; ply++) {
      const up = (s: GameState) => legalMovesFrom({ ...s, turn: "w" }, { r: 3, c: 3 }).filter((m) => m.kind === "necroRaise" || m.kind === "powerReturn");
      // A piece that never moves is left lying by ours, and so is a Pawn that would come back on its last row by a player's.
      const say = (s: GameState) => up(s).filter((m) => !(m.resurrectPieceId === "P" && m.to.r === 7)).map((m) => `${m.to.r}${m.to.c}${m.resurrectPieceId}${m.resurrectOriginalOwner === "b" ? "b" : ""}`).sort();
      if (ours.board[3][3]?.id === "M" && theirs.board[3][3]?.id === "u:Caller") expect(say(theirs)).toEqual(say(ours));
      const lift = ours.turn === "w" && rnd() < 0.7 ? any(up(ours)) : undefined;
      if (lift) {
        const its = up(theirs).find((m) => same(m) === same(lift))!;
        ours = applyMove(ours, lift); theirs = applyMove(theirs, its);
        const [a, b] = [ours, theirs].map((s) => s.board[lift.to.r][lift.to.c]!);
        expect(b).toEqual(a);
        expect([theirs.corpses, theirs.captured]).toEqual([ours.corpses, ours.captured]);
        raised++;
        if (a.undead) turned++;
        continue;
      }
      const takes = allLegalMoves(ours).filter((m) => m.from && m.piece.id !== "M" && m.captured && m.captured.id !== "M"), m = any(takes.length ? takes : allLegalMoves(ours).filter((x) => x.from && x.piece.id !== "M" && !x.kind));
      const twin = m && legalMovesFrom(theirs, m.from!).find((x) => same(x) === same(m) && x.kind === m.kind);
      if (!m || !twin) break;
      ours = applyMove(ours, m); theirs = applyMove(theirs, twin);
    }
  }
  expect([raised > 10, turned > 5]).toEqual([true, true]);
  expect(pieceLines(caller)!.join(" ")).toContain("it can bring back a piece that either side has lost, next to it. It comes back on your side. It comes back on the square where it fell, when that's empty.");
});

test("a lost enemy can come back on any free square too, and only once", () => {
  const thief = made("u:Thief", [line("own"), line("place", { when: "cap", from: "theirs", what: "", far: "next", often: "1" })]);
  const s = game([["K", "w", 0, 0], ["K", "b", 7, 7], ["u:Thief", "w", 3, 3], ["N", "b", 4, 3], ["R", "w", 1, 1]], [thief]);
  const mid = applyMove(s, legalMovesFrom(s, { r: 3, c: 3 }).find((m) => m.captured)!);
  // What it just took is one of the lost ones by then.
  expect(mid.turn).toBe("w");
  const back = legalMovesFrom(mid, { r: 4, c: 3 }).filter((m) => m.kind === "powerReturn");
  expect(back).toHaveLength(8);
  const after = applyMove(mid, back[0]);
  expect(after.board[back[0].to.r][back[0].to.c]).toEqual({ id: "N", color: "w", raisedOnce: true, undead: true });
  expect(after.captured).toEqual({ w: [], b: [] });
  expect(waysFrom(thief.options!)).toEqual([line("own")]);
});

const TWIN = line("team", { then: "mirror", life: "one" });
const mirrored = (id: string, color: "w" | "b", r: number, c: number): [string, "w" | "b", number, number][] => [[id, color, r, c], [id, color, r, 7 - c]];

test("two that share one life go, take and fall as our Twin Towers and Shadow Knights do", () => {
  const ways = { V: made("u:Two", [line("own", { far: "any", dir: "orth" }), TWIN]), E: made("u:Two", [line("own", { far: "L" }), TWIN]) };
  let seed = 11, both = 0, fell = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [ours, two] of Object.entries(ways)) for (let i = 0; i < 80; i++) {
    const r = Math.floor(rnd() * 8), c = Math.floor(rnd() * 4), taken = new Set([`0,0`, `7,7`, `${r},${c}`, `${r},${7 - c}`]), put: [string, "w" | "b", number, number][] = [];
    if (taken.size < 4) continue;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (!taken.has(`${y},${x}`) && rnd() < 0.25) put.push([["N", "B", "R", "Q", "A", "P"][Math.floor(rnd() * 6)], rnd() < 0.6 ? "b" : "w", y, x]);
    for (const color of ["w", "b"] as const) {
      const boards = (id: string, def: PieceDef[]) => {
        const s = game([["K", "w", 0, 0], ["K", "b", 7, 7], ...mirrored(id, "w", r, c), ...put], def), now = { ...s, turn: color };
        return allLegalMoves(now).filter((m) => m.from && (color === "b" ? m.captured?.id === id : m.piece.id === id)
          // Ours can go right through each other, which leaves things as they were.
          && !(m.piece.id === id && m.from.r === m.to.r && (m.from.c < 4 ? m.to.c >= 7 - m.from.c : m.to.c <= 7 - m.from.c))).map((m) => {
          if (m.took || (m.captured && m.partnerCaptured)) both++;
          if (m.blown) fell++;
          return `${m.from!.r}${m.from!.c}${m.to.r}${m.to.c}${m.promotion ?? ""} ${applyMove(now, m).board.map((row) => row.map((p) => (p ? `${p.color}${p.id === id ? "it" : p.id}` : ".")).join(" ")).join("/")}`;
        }).sort();
      };
      expect(boards("u:Two", [two])).toEqual(boards(ours, []));
    }
  }
  expect([both > 20, fell > 20]).toEqual([true, true]);
});

test("two that share one life say what they do, and alone one is a piece like any other", () => {
  const two = made("u:Two", [line("own", { far: "any" }), TWIN]), kings: [string, "w" | "b", number, number][] = [["K", "w", 0, 4], ["K", "b", 7, 4]];
  const s = game([...kings, ...mirrored("u:Two", "w", 2, 1), ["N", "b", 5, 1], ["R", "b", 5, 6], ["B", "b", 3, 0]], [two]);
  const after = applyMove(s, legalMovesFrom(s, { r: 2, c: 1 }).find((m) => m.to.r === 5 && m.to.c === 1)!);
  expect(after.captured.w.map((p) => p.id)).toEqual(["N", "R"]);
  expect(moveLine(after, after.history[0]).said).toBe("White Two b3 and g3 go to b6 and g6, taking Knight on b6 and Rook on g6");
  expect(planMove(s, after)!.cues.filter((x) => x.t === "ghost")).toHaveLength(2);
  const black = { ...s, turn: "b" as const }, lost = applyMove(black, legalMovesFrom(black, { r: 3, c: 0 }).find((m) => m.to.r === 2 && m.to.c === 1)!);
  expect(lost.board.flat().some((p) => p?.id === "u:Two")).toBe(false);
  expect(lost.captured.b.map((p) => p.id)).toEqual(["u:Two", "u:Two"]);
  expect(moveLine(lost, lost.history[0]).said).toBe("Black Bishop a4 takes Two on b3, and Two on g3 falls with it");
  expect(planMove(black, lost)!.cues.some((x) => x.t === "sprite" && x.sheet === "explosion")).toBe(false);
  // One standing alone, or not in the mirror of the other, goes by itself.
  const one = game([...kings, ["u:Two", "w", 2, 1], ["u:Two", "w", 3, 6]], [two]);
  expect(legalMovesFrom(one, { r: 2, c: 1 }).every((m) => m.kind === undefined)).toBe(true);
  expect(plainLine(TWIN)).toBe("When it moves, another one of its kind makes the same move in a mirror. The two share one life: neither goes without the other, both can take, and both are gone when one is taken.");
  expect(waysFrom(two.options!)).toEqual([line("own", { far: "any" })]);
  expect(problemWith([RUN(), TWIN], false)).toContain("only where they land");
});

test("what it says and what goes with it", () => {
  const l = RUN();
  expect(plainLine(l)).toBe("It moves or takes any distance, straight. It takes every enemy in its way and goes on.");
  expect(pieceLines(made("u:Bull", [l]))!.join(" ")).toBe("It goes any distance in a straight line, taking every enemy in its way. Where it takes everything in its way, only your own pieces, shields and armor stop it.");
  expect(waysFrom(made("u:Bull", [l]).options!)).toEqual([l]);
  // One that takes nothing has nothing to run over.
  expect(setPart(l, "does", "move").v.jump).toBe("no");
  expect(problemWith([l, line("change", { when: "cap", who: "taken", into: "P" })], false)).toContain("taken for good");
});

for (const id of Object.keys(OUR_LINES)) test(`a new piece that starts as our ${PIECE_LIBRARY[id].name} plays like it`, () => {
  const lines = OUR_LINES[id](), def: PieceDef = { ...made("u:Me", lines), facesForward: true };
  expect(problemWith(lines, false)).toBeNull();
  expect(linesOf(def)?.lines).toEqual(lines);
  let seed = 7, same = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = <T,>(of: T[]) => of[Math.floor(rnd() * of.length)];
  for (let i = 0; i < 30; i++) {
    const r = id === "S" ? 1 : 1 + Math.floor(rnd() * 5), c = Math.floor(rnd() * (id === "J" ? 7 : 8)), at = new Map<string, [string, "w" | "b", number, number]>();
    const put = (p: string, color: "w" | "b", y: number, x: number) => void (at.has(`${y},${x}`) || at.set(`${y},${x}`, [p, color, y, x]));
    put("me", "w", r, c);
    if (id === "J") put("me", "w", r, c + 1);
    if (id === "E" || id === "V") put("me", "w", r, 7 - c);
    // Leaving a King in check with its first step and coming back with the second is something only the King's Hand can do.
    if (id !== "H") put("K", "w", 0, Math.floor(rnd() * 8));
    put("K", "b", 7, Math.floor(rnd() * 8));
    for (let n = 0; n < 14; n++) put(any(["Q", "R", "B", "N", "P"]), any(["w", "b", "b"]), 1 + Math.floor(rnd() * 6), Math.floor(rnd() * 8));
    // Everything it can bring about in a turn, and everything the other side can do to it.
    const after = (me: string, turn: "w" | "b") => {
      const s = { ...game([...at.values()].map(([p, ...x]) => [p === "me" ? me : p, ...x]), [def]), turn }, out = new Set<string>();
      const look = (from: GameState, sq: Square, deep: number) => legalMovesFrom(from, sq).forEach((m) => {
        if (m.captured?.id === "K" || (id === "V" && sq.r === m.to.r && (c < 4 ? m.to.c >= 7 - c : m.to.c <= 7 - c))) return;
        const next = applyMove(from, m);
        if (next.pendingHand && deep) look(next, next.pendingHand, deep - 1); else out.add(show(next));
      });
      const show = (x: GameState) => x.board.map((row) => row.map((p) => (p ? p.color + (p.id === me ? "it" : p.id) : ".")).join(" ")).join("/");
      if (turn === "w") look(s, { r, c }, 1);
      else for (const m of allLegalMoves(s)) if (m.captured?.id === me) out.add(show(applyMove(s, m)));
      return [...out].sort();
    };
    for (const turn of ["w", "b"] as const) { const [a, b] = [after(id, turn), after("u:Me", turn)]; expect(b).toEqual(a); same += a.length; }
  }
  expect(same).toBeGreaterThan(40);
  // Plenty of boards for each piece, so it takes longer when every other test runs beside it.
}, 60_000);

test("the Wizard hears what one of ours does when a wish names it", async () => {
  expect(oursIn("a piece like your Archer, but it can't shoot backwards")).toBe("A");
  expect(oursIn("Something similar to the Juggernaut that can turn")).toBe("J");
  expect(oursIn("a copy of the Twin Towers with bishop moves")).toBe("V");
  // By itself it's only what a piece is called.
  expect(oursIn("a wizard that freezes enemies")).toBeUndefined();
  expect(oursIn("a dragon that moves like a queen")).toBeUndefined();
  const asked: string[] = [], lines = [line("own"), line("attack", { dir: "diag", far: "2-3" })];
  const made = await makePiece({ text: "a piece like your Archer that can't jump" }, async (p) => { asked.push(p); return { lines, parts: [["like your Archer that can't jump", "lines"]] }; }, null);
  expect(asked[0]).toStartWith('The Archer of this game is: [{"k":"own"');
  expect(asked[0]).toContain('The player\'s wish: "a piece like your Archer that can\'t jump"');
  expect(made!.made.spell!.lines).toHaveLength(2);
});

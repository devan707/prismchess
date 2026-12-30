import { expect, test } from "bun:test";
import { buildDiagram, type Marker } from "../src/components/chess/diagrams";
import { powersOn, reachOf, sizeFor, turnedOver } from "../src/components/pieces/reach";
import type { MoveOption, StepDirAbs } from "../src/game/customMovement";
import { moveTargetsFrom, powerMovesFrom, pseudoMovesFrom } from "../src/game/moves";
import { PIECE_LIBRARY } from "../src/game/pieces";
import type { Power } from "../src/game/powers";
import { initialStateFromDesign } from "../src/game/rules";
import type { GameState, MoveTarget, PieceDef } from "../src/game/types";

const N = 11;
const MID = 5;
/** What the board marks round a white piece, alone in the middle of it, on empty squares. Up the board is up the card. */
function onBoard(def: PieceDef, reach: number) {
  const s = initialStateFromDesign({
    rows: N, cols: N, reserves: { w: {}, b: {} }, customPieces: PIECE_LIBRARY[def.id] ? [] : [def],
    placements: [{ color: "w", pieceId: def.id, r: MID, c: MID }],
  }) as GameState;
  const out = new Map<string, MoveTarget>();
  for (const t of moveTargetsFrom(s, { r: MID, c: MID }, false)) {
    const up = MID - t.square.r, right = t.square.c - MID;
    if (Math.max(Math.abs(up), Math.abs(right)) <= reach) out.set(`${up},${right}`, t);
  }
  return out;
}
const sorted = (m: Iterable<[string, string]>) => [...m].map(([k, v]) => `${k} ${v}`).sort();

/** The board's word for each mark on our own cards. An empty square that it only takes on gets the orange dot there. */
const MARK: Record<Exclude<Marker, "g">, string> = { m: "move", b: "attack", a: "attack", s: "ranged" };
// The Juggernaut covers two squares, so the board shades the pair in place of dots.
// The Pawn's and the Shapeshifter Pawn's two-square step is theirs only from their own row.
for (const id of ["K", "Q", "R", "B", "N", "A", "D", "W", "M", "Z"]) {
  test(`the ${PIECE_LIBRARY[id].name}'s card has the board's marks`, () => {
    const card = buildDiagram(id)!;
    const marks = new Map<string, string>();
    for (const m of card.markers) {
      if (m.type === "g") continue;
      const k = `${m.r - 3},${m.c - 3}`;
      // A Dragon can fly where its breath can reach: a dot in the target.
      marks.set(k, marks.has(k) ? "ranged move" : MARK[m.type]);
    }
    const board = [...onBoard(PIECE_LIBRARY[id], 3)].map(([k, t]) => [k, t.kind + (t.walks ? ` ${t.walks}` : "")] as [string, string]);
    expect(sorted(marks)).toEqual(sorted(board));
  });
}

let seed = 5;
const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
const DIRS: StepDirAbs[] = ["N", "SE", "W", "any-orth", "any-diag", "any-8"];

test("a player's piece has the board's marks on its card, whatever it can do", () => {
  let both = 0;
  for (let i = 0; i < 300; i++) {
    const options: MoveOption[] = Array.from({ length: 1 + rnd(3) }, (_, k) => ({
      id: `${k}`,
      kind: (["move-or-capture", "move-only", "capture-only"] as const)[rnd(3)],
      condition: rnd(4) ? "none" : "from-starting-square",
      steps: [{ direction: { kind: "absolute", dir: DIRS[rnd(6)] }, distance: ([1, 2, 3, "unlimited"] as const)[rnd(4)], jumps: !rnd(3), captures: true }],
    }));
    const leaps = rnd(2) ? [{ dr: -2, dc: 0 }, { dr: 2, dc: 2 }, { dr: 1, dc: 0 }] : [];
    const def = {
      id: "custom:made", name: "Made", glyph: "?", movement: {}, facesForward: true, options,
      ...(leaps.length ? { rangedCapture: { spec: { leaps } } } : {}),
    } as unknown as PieceDef;
    const { map, shots } = reachOf({ options, ranged: { leaps } }, N);
    const card = new Map<string, string>();
    for (const [k, reach] of map) card.set(k, reach === "move" ? "move" : "attack");
    for (const k of shots) {
      const reach = map.get(k);
      // A dot in the target wherever it can also walk, in the color of that move.
      card.set(k, `ranged${reach && reach !== "capture" ? ` ${reach}` : ""}`);
      if (reach) both++;
    }
    const board = [...onBoard(def, MID)].map(([k, t]) => [k, t.kind + (t.walks ? ` ${t.walks}` : "")] as [string, string]);
    const flat = [...card].map(([k, v]) => { const [r, c] = k.split(",").map(Number); return [`${r - MID},${c - MID}`, v] as [string, string]; });
    expect(sorted(flat)).toEqual(sorted(board));
  }
  expect(both).toBeGreaterThan(20);
}, 60_000);

test("a tiny board is just big enough, and a short slide stops short of its edge", () => {
  const tiny = (...specs: Parameters<typeof sizeFor>[0]) => sizeFor(specs, 7, 21, true);
  expect(tiny({ leaps: [{ dr: 1, dc: 1 }] })).toBe(7);
  expect(tiny({ slides: [{ dr: 0, dc: 1 }] })).toBe(7);
  expect(tiny({ slides: [{ dr: 0, dc: 1, max: 3 }] })).toBe(9);
  expect(tiny(undefined, { leaps: [{ dr: 0, dc: -6 }] })).toBe(13);
  expect(tiny({ leaps: [{ dr: 15, dc: 0 }] })).toBe(21);
  const { slides } = reachOf({ movement: { slides: [{ dr: 0, dc: 1, max: 3 }] } }, 9);
  expect(slides).toEqual([{ dr: 0, dc: 1, n: 3, endless: false, from: [0, 0] }]);
});

/** A piece in the middle of the board, with an enemy knight on every other square or nothing at all, seen as on its card: up is ahead. */
function among(def: PieceDef, others: (up: number, right: number) => "w" | "b" | null) {
  const placements = [{ color: "w" as const, pieceId: def.id, r: MID, c: MID }, ...Array.from({ length: N * N }, (_, i) => ({ r: Math.floor(i / N), c: i % N })).flatMap(({ r, c }) => {
    const color = r === MID && c === MID ? null : others(r - MID, c - MID);
    return color ? [{ color, pieceId: "N", r, c }] : [];
  })];
  const s = initialStateFromDesign({ rows: N, cols: N, reserves: { w: {}, b: {} }, customPieces: [def], placements }) as GameState;
  const { wait: _a, wait2: _b, wait3: _c, ...me } = s.board[MID][MID]!;
  s.board[MID][MID] = me;
  return s;
}
const from = { r: MID, c: MID };
const onCard = (sq: { r: number; c: number }) => `${2 * MID - sq.r},${sq.c}`;
const same = (a: Iterable<string>, b: Iterable<string>) => expect([...new Set(a)].sort()).toEqual([...new Set(b)].sort());
const made = (abilities: Power[], more: Partial<PieceDef> = {}) => ({ id: "custom:able", name: "Able", glyph: "?", movement: {}, facesForward: true, options: [], abilities, ...more }) as unknown as PieceDef;

test("an attack from where it stands is drawn on the squares it hits, whether it rests or not", () => {
  for (const dir of ["orth", "diag", "all", "fwd", "back", "side", "fdiag", "bdiag", "N,E", "SW"])
    for (const [min, max] of [[1, undefined], [1, 3], [2, 4]] as const)
      for (const hits of ["one", "line"] as const) {
        const ready = made([{ does: "fire", reach: "line", every: 1, dir, min, max, hits }]), rests = made([{ does: "fire", reach: "line", every: 3, dir, min, max, hits }]);
        const card = powersOn(ready, N);
        same(card.shots, moveTargetsFrom(among(ready, () => null), from, false).map((t) => onCard(t.square)));
        expect(card.slow.size + card.keys.length).toBe(0);
        const slow = powersOn(rests, N);
        same(slow.slow, powerMovesFrom(among(rests, () => "b"), from).map((m) => onCard(m.to)));
        expect(slow.keys).toEqual([{ mark: "shot", words: "Shoots, every 3 turns" }]);
      }
});

test("a power is drawn on the squares it works on", () => {
  const reaches: Partial<Power>[] = [{ reach: "next" }, { reach: "near" }, { reach: "near", min: 2, max: 4 }, { reach: "line" }, { reach: "line", min: 2 }];
  for (const reach of reaches)
    for (const [does, who] of [["freeze", "b"], ["take", "b"], ["turn", "b"], ["swap", "w"], ["shield", "w"], ["teleport", null], ["summon", null]] as const) {
      const def = made([{ does, every: 5, ...reach, ...(does === "summon" ? { pieces: ["N"] } : {}) } as Power]);
      const uses = powerMovesFrom(among(def, () => who), from).map((m) => onCard(m.to)).filter((k) => k !== `${MID},${MID}`);
      expect(uses.length).toBeGreaterThan(0);
      const card = powersOn(def, N);
      same(card.area.keys(), uses);
      expect(card.keys.map((k) => k.mark)).toEqual(["area"]);
    }
  for (const dir of ["orth", "diag", "side", "fwd"]) {
    const def = made([{ does: "summon", reach: "next", every: 5, pieces: ["N"], each: true, dir }]);
    same(powersOn(def, N).area.keys(), powerMovesFrom(among(def, () => null), from).flatMap((m) => [m.to, ...(m.more ?? [])]).map(onCard));
  }
  const words = (p: Partial<Power>) => powersOn(made([{ reach: "anywhere", every: 0, ...p } as Power]), N);
  expect(words({ does: "take" }).keys).toEqual([{ mark: "power", words: "Takes a piece anywhere, once a game" }]);
  expect(words({ does: "take" }).area.size).toBe(0);
  expect(words({ does: "fire", dir: "diag", hits: "line", every: 1, when: "take" }).keys).toEqual([{ mark: "power", words: "Attacks when it takes" }]);
});

test("a jump that needs a piece shows where one stands, and where it then lands", () => {
  const way = (step: Partial<MoveOption["steps"][number]>, kind: MoveOption["kind"] = "move-or-capture"): MoveOption =>
    ({ kind, condition: "none", steps: [{ direction: { kind: "absolute", dir: "any-8" }, distance: 2, jumps: false, captures: true, ...step }] });
  const ways: [MoveOption, string][] = [
    [way({ hop: "take" }, "capture-only"), "take"], [way({ hop: "take", distance: "unlimited" }), "take"], [way({ hop: "behind", distance: "unlimited" }), "any"],
    [way({ hop: "behind", whose: "mine" }), "mine"], [way({ hop: "past", distance: "unlimited", whose: "foes" }), "foes"], [way({ hop: "past", distance: 4 }), "any"],
    [way({ hop: "past", distance: 4, exact: true }), "any"], [way({ over: true, jumps: true }), "any"], [way({ over: true, jumps: true, distance: 3 }), "any"],
  ];
  for (const [option, kind] of ways) {
    const def = made([], { options: [option] });
    const { map, hurdles, landings } = reachOf({ options: [option] }, N);
    expect([...new Set(hurdles.values())] as string[]).toEqual([kind]);
    expect(hurdles.size).toBe(8);
    expect(pseudoMovesFrom(among(def, () => null), from)).toEqual([]);
    const board = among(def, (up, right) => (hurdles.has(`${MID - up},${MID + right}`) ? (kind === "mine" ? "w" : "b") : null));
    same(map.keys(), pseudoMovesFrom(board, from).map((m) => onCard(m.to)));
    same(landings, kind === "take" ? map.keys() : []);
  }
  // Where it can go anyway, nothing says that it needs a piece.
  expect(reachOf({ options: [way({ hop: "behind" }), way({ distance: "unlimited" })] }, N).hurdles.size).toBe(0);
});

test("a piece from before 1.2 is drawn the way White sees it", () => {
  const option: MoveOption = { kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir: "N" }, distance: 2, jumps: false, captures: true }] };
  const def = made([], { options: [option], facesForward: undefined });
  const card = turnedOver(reachOf({ options: [option] }, N), N);
  same(card.map.keys(), pseudoMovesFrom(among(def, () => null), from).map((m) => onCard(m.to)));
  expect(card.slides).toEqual([{ dr: 1, dc: 0, n: 2, endless: false, from: [0, 0] }]);
});

test("what a big piece does goes from all of its squares", () => {
  for (const size of ["wide", "long", "square"] as const) {
    const at = { r: size === "wide" ? MID : MID - 1, c: size === "long" ? MID : MID - 1 };
    const mine = (r: number, c: number) => r >= at.r && r <= MID && c >= at.c && c <= MID;
    const board = (def: PieceDef, color: "w" | "b" | null) => initialStateFromDesign({ rows: N, cols: N, reserves: { w: {}, b: {} }, customPieces: [def], placements: Array.from({ length: N * N }, (_, i) => i).flatMap((i): { color: "w" | "b"; pieceId: string; r: number; c: number }[] => {
      const r = Math.floor(i / N), c = i % N;
      return mine(r, c) ? [{ color: "w", pieceId: def.id, r, c }] : color ? [{ color, pieceId: "N", r, c }] : [];
    }) }) as GameState;
    const ready = (def: PieceDef, color: "w" | "b" | null) => { const s = board(def, color); s.board.forEach((row) => row.forEach((p) => { if (p) { delete p.wait; delete p.wait2; delete p.wait3; } })); return s; };
    for (const dir of ["orth", "diag", "all", "fwd", "side", "fdiag"])
      for (const [min, max] of [[1, undefined], [1, 3], [2, 4]] as const) {
        const def = made([{ does: "fire", reach: "line", every: 3, dir, min, max, hits: "one" }], { size });
        same(powersOn(def, N).slow, powerMovesFrom(ready(def, "b"), at).map((m) => onCard(m.to)));
      }
    for (const reach of [{ reach: "next" }, { reach: "near" }, { reach: "near", min: 2, max: 4 }, { reach: "line" }] as Partial<Power>[]) {
      const def = made([{ does: "freeze", every: 5, ...reach } as Power], { size }), uses = powerMovesFrom(ready(def, "b"), at).map((m) => onCard(m.to));
      expect(uses.length).toBeGreaterThan(0);
      same(powersOn(def, N).area.keys(), uses);
    }
    for (const dir of ["orth", "diag", "side", "fwd"]) {
      const def = made([{ does: "summon", reach: "next", every: 5, pieces: ["N"], each: true, dir }], { size });
      same(powersOn(def, N).area.keys(), powerMovesFrom(ready(def, null), at).flatMap((m) => [m.to, ...(m.more ?? [])]).map(onCard));
    }
  }
});

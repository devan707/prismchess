/**
 * Proves that `core.ts` plays the same game as `moves.ts`.
 *
 *   bun src/game/ai/coreCheck.ts [seconds] [seed]
 *
 * Plays random games on the built-in games and on made-up boards full of
 * random pieces, some of them with squares cut out, and at every position compares the full list of legal moves,
 * the board after a move, whose turn it is, and check. Run it after any change
 * to `moves.ts`; it prints the first differences it finds and exits 1.
 */
import type { Design, GameState, Move, PieceDef, PieceId } from "../types";
import { allLegalMoves, applyMoveToState, inCheck } from "../moves";
import { applyMove, initialStateFromDesign, onlyBareKings } from "../rules";
import { BUILTIN_GAMES } from "../library";
import { ALL_BUILTIN_IDS } from "../pieces";
import { MAX_SIDE } from "../squares";
import type { MoveOption } from "../customMovement";
import { MAX_EVERY, POWERS, REACHES, SELF, isPowerMove, type PowerAction, type PowerReach } from "../powers";
import { Position, Rules, coreKey, coreSupports, moveKeyOf, typeOf, colorOf, waitOf, frozenOf, shieldOf } from "./core";

let seed = Number(process.argv[3] ?? 1) | 0 || 1;
const rnd = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];

/** Goes a set distance or not at all, and only when nothing is in the way. */
const exactly = (
  dir: "any-orth" | "any-diag" | "any-8" | "N" | "NE",
  distance: number,
  over: Partial<MoveOption> = {},
): MoveOption => ({
  kind: "move-or-capture",
  condition: "none",
  steps: [
    { direction: { kind: "absolute", dir }, distance, jumps: false, captures: true, exact: true },
  ],
  ...over,
});
const hop = (dir: "N" | "any-diag" | "any-orth", distance: number, more: Partial<MoveOption> = {}): MoveOption => ({
  kind: "move-or-capture",
  condition: "none",
  steps: [{ direction: { kind: "absolute", dir }, distance, jumps: true, over: true, captures: true }],
  ...more,
});
const BASE_PIECES: PieceDef[] = [
  {
    id: "u:zebra",
    name: "Zebra",
    glyph: "z",
    options: [
      {
        kind: "move-or-capture",
        condition: "none",
        steps: [
          { captures: true, direction: { kind: "absolute", dir: "N" }, distance: 3, jumps: true },
          {
            captures: true,
            direction: { kind: "relative", rel: "any-perp" },
            distance: 2,
            jumps: true,
          },
        ],
      },
      {
        kind: "move-only",
        condition: "from-starting-square",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-orth" },
            distance: 2,
            jumps: false,
          },
        ],
      },
    ],
  },
  {
    id: "u:treb",
    name: "Trebuchet",
    glyph: "t",
    pointsOverride: 8,
    options: [
      {
        kind: "move-only",
        condition: "none",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-orth" },
            distance: 1,
            jumps: false,
          },
        ],
      },
    ],
    rangedCapture: {
      timing: "replace",
      spec: {
        leaps: [4, 5].flatMap((k) => [
          { dr: k, dc: 0 },
          { dr: -k, dc: 0 },
          { dr: 0, dc: k },
          { dr: 0, dc: -k },
        ]),
      },
    },
  },
  {
    id: "u:mix",
    name: "Mixed",
    glyph: "m",
    options: [
      {
        kind: "capture-only",
        condition: "none",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-diag" },
            distance: "unlimited",
            jumps: false,
          },
        ],
      },
      {
        kind: "move-or-capture",
        condition: "none",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-8" },
            distance: 1,
            jumps: false,
          },
        ],
      },
      {
        kind: "capture-only",
        condition: "from-starting-square",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-orth" },
            distance: 3,
            jumps: false,
          },
        ],
      },
    ],
  },
  // Hops only when there's a piece to hop over.
  {
    id: "u:hopper",
    name: "Hopper",
    glyph: "h",
    options: [
      hop("N", 2, { kind: "move-only" }),
      hop("any-diag", 3),
      hop("any-orth", 2, { kind: "capture-only", condition: "from-starting-square" }),
      exactly("any-8", 1),
    ],
  },
  { id: "u:strider", name: "Strider", glyph: "s", options: [exactly("any-orth", 2)] },
  {
    id: "u:marcher",
    name: "Marcher",
    glyph: "m",
    options: [
      exactly("N", 3, { kind: "move-only" }),
      exactly("NE", 2, { kind: "capture-only" }),
      exactly("any-8", 3, { condition: "from-starting-square" }),
      // Reaches some of the same squares another way.
      {
        kind: "move-or-capture",
        condition: "none",
        steps: [
          {
            direction: { kind: "absolute", dir: "any-diag" },
            distance: 2,
            jumps: false,
            captures: true,
          },
        ],
      },
    ],
  },
];
/** Each piece the old way and turned to face its opponent. */
const TEST_PIECES: PieceDef[] = [
  ...BASE_PIECES,
  ...BASE_PIECES.map((p) => ({ ...p, id: `${p.id}f`, facesForward: true as const })),
  {
    id: "u:lance",
    name: "Lance",
    glyph: "l",
    facesForward: true,
    movement: { leaps: [{ dr: 1, dc: 1 }], slides: [{ dr: -1, dc: 0 }] },
    capture: { slides: [{ dr: -1, dc: 1, max: 3 }], leaps: [{ dr: -2, dc: 1 }] },
    rangedCapture: {
      spec: {
        leaps: [
          { dr: -3, dc: 0 },
          { dr: -1, dc: -2 },
        ],
      },
      timing: "replace",
    },
  },
  // Pawns that also throw.
  {
    id: "u:snowman",
    name: "Snowman",
    glyph: "s",
    special: "pawn",
    facesForward: true,
    rangedCapture: { spec: { leaps: [{ dr: -2, dc: 0 }] }, timing: "replace" },
  },
  {
    id: "u:thrower",
    name: "Thrower",
    glyph: "h",
    special: "pawn",
    rangedCapture: {
      spec: {
        leaps: [
          { dr: 1, dc: 1 },
          { dr: -3, dc: 0 },
          { dr: 0, dc: 2 },
        ],
      },
      timing: "replace",
    },
  },
];

/** Gives some of the pieces a power, and lets some turn into others on the far side. */
function withPowers(pieces: PieceDef[]): PieceDef[] {
  const some = (from: PieceId[]) => from.filter(() => rnd() < 0.3);
  const any = ["Q", "R", "B", "N", "P", "A", "D", "S", "X", "W", "M", "T", "H", "Z", "K", "J", "E", "Y", "u:zebraf", "u:hopper"];
  return pieces.map((p) => {
    if (p.special || rnd() < 0.5) return p;
    const does = pick(Object.keys(POWERS) as PowerAction[]);
    const named = [...some(any), ...(rnd() < 0.3 ? [SELF] : [])];
    return {
      ...p,
      ...(rnd() < 0.75
        ? {
            power: {
              does,
              reach: pick(Object.keys(REACHES) as PowerReach[]),
              every: pick([0, 0, 1, 2, 3, 5, MAX_EVERY]),
              ...(does === "summon" || rnd() < 0.3 ? { pieces: named.length ? named : ["P"] } : {}),
            },
          }
        : {}),
      ...(rnd() < 0.4 ? { promotes: some(any) } : {}),
    };
  });
}

function randomDesign(): Design {
  const customPieces = rnd() < 0.6 ? withPowers(TEST_PIECES) : TEST_PIECES;
  const side = rnd() < 0.15 ? MAX_SIDE - 2 : 8;
  const rows = 3 + Math.floor(rnd() * side),
    cols = 3 + Math.floor(rnd() * side);
  // Half the boards have squares cut out: a few, or as many as every third one.
  const holes = rnd() < 0.5 ? 0 : rnd() * 0.35;
  const squares: NonNullable<Design["squares"]> = [];
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (rnd() < holes && rows * cols - squares.length > 8) squares.push({ r, c, is: "gone" });
      else cells.push([r, c]);
  const placements: Design["placements"] = [];
  const free = new Set(cells.map(([r, c]) => `${r},${c}`));
  const put = (pieceId: PieceId, color: "w" | "b", at?: [number, number]) => {
    const [r, c] =
      at ??
      (pick([...free])
        .split(",")
        .map(Number) as [number, number]);
    if (!free.delete(`${r},${c}`)) return false;
    placements.push({ r, c, pieceId, color });
    return true;
  };
  const pool = [
    ...ALL_BUILTIN_IDS.filter((x) => !["K", "G", "L"].includes(x)),
    ...TEST_PIECES.map((p) => p.id),
  ];
  const some = rnd() < 0.5 ? pool.filter(() => rnd() < 0.3) : pool;
  const kinds = some.length ? some : pool;
  put(pick(["K", "K", "G", "L"]), "w");
  put(pick(["K", "K", "G", "L"]), "b");
  const n = 2 + Math.floor(rnd() * Math.min(22, cells.length * 0.5));
  for (let i = 0; i < n && free.size > 3; i++) {
    const id = pick(kinds),
      color = rnd() < 0.5 ? ("w" as const) : ("b" as const);
    const [r, c] = pick([...free])
      .split(",")
      .map(Number);
    if (id === "J") {
      const at: [number, number] = cols > rows ? [r + 1, c] : [r, c + 1];
      if (free.has(`${at[0]},${at[1]}`)) {
        put("J", color, [r, c]);
        put("J", color, at);
      }
    } else if (id === "E" || id === "V") {
      if (free.has(`${r},${cols - 1 - c}`)) {
        put(id, color, [r, c]);
        put(id, color, [r, cols - 1 - c]);
      }
    } else if (id === "Y" && placements.filter((p) => p.pieceId === "Y").length > 1) continue;
    else put(id, color, [r, c]);
  }
  const reserves: Design["reserves"] = { w: {}, b: {} };
  if (rnd() < 0.3) {
    reserves.w.X = 2;
    reserves.b.X = 1;
  }
  if (rnd() < 0.2) {
    reserves.w[pick(["N", "R", "P", "A"])] = 1;
    reserves.b.Q = 1;
  }
  return { rows, cols, placements, reserves, customPieces, ...(squares.length ? { squares } : {}) };
}

function snapshot(p: Position, R: Rules): string {
  let out = `${p.stm}|${p.ep}|${p.pending}|`;
  for (let s = 0; s < R.N; s++)
    if (p.bd[s])
      out += `${s}${R.types[typeOf(p.bd[s])].id}${colorOf(p.bd[s])}${p.bd[s] & 1024 ? "r" : waitOf(p.bd[s]) || ""}${"_".repeat(frozenOf(p.bd[s]))}${"^".repeat(shieldOf(p.bd[s]))},`;
  return out;
}
function snapshotState(s: GameState): string {
  const sq = (x: { r: number; c: number } | null | undefined) => (x ? x.r * s.cols + x.c : -1);
  let out = `${s.turn === "w" ? 0 : 1}|${sq(s.enPassant)}|${sq(s.pendingHand)}|`;
  s.board.forEach((row, r) =>
    row.forEach((p, c) => {
      if (p) out += `${r * s.cols + c}${p.id}${p.color === "w" ? 0 : 1}${p.raisedOnce ? "r" : p.wait ? (p.wait < 0 ? 31 : p.wait) : ""}${"_".repeat(p.frozen ?? 0)}${"^".repeat(p.shield ?? 0)},`;
    }),
  );
  return out;
}

if (import.meta.main) {
  const until = Date.now() + Number(process.argv[2] ?? 20) * 1000;
  const buf = new Int32Array(1 << 17);
  let games = 0,
    positions = 0,
    applied = 0,
    bad = 0;
  const used: Record<string, number> = {};
  const fail = (what: string, s: GameState, detail: string) => {
    if (bad++ < 6)
      console.log(
        `DIFF ${what} ${s.rows}x${s.cols} ply ${s.history.length}\n  ${detail}\n  ${snapshotState(s)}\n  last ${JSON.stringify(s.history.at(-1) ?? null)}`,
      );
  };
  while (Date.now() < until && bad < 200) {
    const d = rnd() < 0.35 ? pick(BUILTIN_GAMES).build() : randomDesign();
    let s = initialStateFromDesign(d);
    if (!coreSupports(s)) {
      fail("unsupported", s, "");
      continue;
    }
    const R = new Rules(s.rows, s.cols, s);
    const p = new Position(R);
    p.oneHalf = false;
    games++;
    let live = null as Position | null;
    for (let ply = 0; ply < 80; ply++) {
      const legal = allLegalMoves(s);
      p.load(s);
      if (live && (live.hA !== p.hA || live.hB !== p.hB)) fail("hash after playing on", s, "");
      if (live && (live.mat[0] !== p.mat[0] || live.mat[1] !== p.mat[1]))
        fail("material sum", s, "");
      positions++;
      if (onlyBareKings(s) !== p.bareKings()) fail("bare kings", s, "");
      const wantCheck = inCheck(s, s.turn);
      if (wantCheck !== p.royalAttacked(p.stm)) fail("check", s, `rules ${wantCheck}`);
      const want = new Set(legal.map((m) => moveKeyOf(m, R)));
      const n = p.gen(buf),
        h0 = p.hA,
        h1 = p.hB,
        snap = snapshot(p, R);
      const got = new Map<string, number>();
      const list = Array.from(buf.subarray(0, n));
      for (const m of list) {
        if (p.make(m)) {
          p.unmake();
          got.set(coreKey(m, R), m);
        }
        if (p.hA !== h0 || p.hB !== h1 || snapshot(p, R) !== snap) {
          fail("undo", s, coreKey(m, R));
          p.load(s);
        }
      }
      const missing = [...want].filter((k) => !got.has(k)),
        extra = [...got.keys()].filter((k) => !want.has(k));
      if (missing.length || extra.length)
        fail("moves", s, `missing ${missing.slice(0, 4)} extra ${extra.slice(0, 4)}`);
      if (legal.length === 0) break;
      // Compare the result of a few moves, then play one.
      for (let i = 0; i < 4; i++) {
        const m = pick(legal),
          c = got.get(moveKeyOf(m, R));
        if (c === undefined) continue;
        applied++;
        if (isPowerMove(m)) used[m.kind!] = (used[m.kind!] ?? 0) + 1;
        const next = applyMoveToState(s, m);
        p.make(c);
        if (snapshot(p, R) !== snapshotState(next))
          fail(
            "result",
            s,
            `${coreKey(c, R)}\n  got ${snapshot(p, R)}\n  want ${snapshotState(next)}`,
          );
        p.unmake();
      }
      const loud = legal.filter((m) => m.captured || m.kind === "necroRaise" || isPowerMove(m));
      const m = loud.length && rnd() < 0.4 ? pick(loud) : pick(legal);
      const c = got.get(moveKeyOf(m, R));
      if (c === undefined) break;
      p.make(c);
      live = p;
      const keep = { hA: p.hA, hB: p.hB, mat: [...p.mat] };
      s = applyMove(s, m);
      const q = new Position(R);
      q.load(s);
      if (keep.hA !== q.hA || keep.hB !== q.hB) fail("hash", s, moveKeyOf(m, R));
      live = null;
    }
  }
  console.log(
    `${games} games, ${positions} positions, ${applied} moves compared, ${bad} differences`,
  );
  console.log(`Powers among them: ${JSON.stringify(used)}`);
  process.exit(bad ? 1 : 0);
}

import { expect, test } from "bun:test";
import { buildDiagram, type Marker } from "../src/components/chess/diagrams";
import { reachOf, sizeFor } from "../src/components/pieces/reach";
import type { MoveOption, StepDirAbs } from "../src/game/customMovement";
import { moveTargetsFrom } from "../src/game/moves";
import { PIECE_LIBRARY } from "../src/game/pieces";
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

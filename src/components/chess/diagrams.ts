import type { PieceId } from "@/game/types";

/** m: only moves there. a: only takes there. b: either. s: shoots there and stays put.
 *  g: magic, neither a move nor a capture. */
export type Marker = "m" | "a" | "b" | "s" | "g";

/** A worked example: friendly blocker(s), an enemy target, and the numbered path. */
export interface Scenario {
  rows: number;
  cols: number;
  /** The piece's own square in the scenario. */
  self: { r: number; c: number };
  /** Friendly blockers (rendered as same-color piece glyphs, no markers). */
  friends: Array<{ r: number; c: number; id: PieceId }>;
  /** Enemy targets (rendered as opposite-color glyphs with a capture ring). */
  enemies: Array<{ r: number; c: number; id: PieceId }>;
  /** Ordered path squares 1..N — each is rendered with its step number. */
  path: Array<{ r: number; c: number }>;
  /** One-line caption shown under the scenario. */
  caption: string;
}

interface Diagram {
  rows: number;
  cols: number;
  /** Center squares occupied by the piece itself (usually 1). */
  center: Array<{ r: number; c: number }>;
  markers: Array<{ r: number; c: number; type: Marker }>;
  /** The word for this piece's magic, as in "Raises". */
  magic?: string;
  /** Pieces of its own side, to show what the magic is for. */
  friends?: Array<{ r: number; c: number; id: PieceId }>;
  /** Optional one-line note (used for pieces that can't be drawn — Portal, Dragon, Barricade). */
  note?: string;
  /** Optional worked example with friendlies/enemies, for path-dependent pieces. */
  scenario?: Scenario;
}


function ray(
  out: Array<{ r: number; c: number; type: Marker }>,
  cr: number,
  cc: number,
  dr: number,
  dc: number,
  len: number,
  type: Marker,
) {
  for (let k = 1; k <= len; k++) {
    out.push({ r: cr + dr * k, c: cc + dc * k, type });
  }
}

const ORTHO: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG: Array<[number, number]> = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ALL8: Array<[number, number]> = [...ORTHO, ...DIAG];

/** Build a movement diagram for a known piece. Returns null if unsupported. */
export function buildDiagram(id: PieceId): Diagram | null {
  // Default grid: 7x7 with the piece in the center.
  const rows = 7;
  const cols = 7;
  const cr = 3;
  const cc = 3;
  const center = [{ r: cr, c: cc }];
  const markers: Array<{ r: number; c: number; type: Marker }> = [];

  switch (id) {
    case "K":
    case "H":
      for (const [dr, dc] of ALL8) markers.push({ r: cr + dr, c: cc + dc, type: "b" });
      return { rows, cols, center, markers };
    case "G":
    case "L": {
      // Regent / Lich King: TWO king-steps per turn (second is mandatory and
      // may return to the starting square). Show every square reachable in
      // up to 2 king-steps (Chebyshev ≤ 2) — the full 5×5 ring around the
      // piece. Royal: must not end the turn in check.
      const m: Array<{ r: number; c: number; type: Marker }> = [];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          if (dr === 0 && dc === 0) continue;
          m.push({ r: cr + dr, c: cc + dc, type: "b" });
        }
      }
      return {
        rows,
        cols,
        center,
        markers: m,
        note:
          id === "L"
            ? "Lich King: two king-steps per turn (the second step is mandatory and may return to the starting square). Royal — checkmating it wins the game, and it can never step into or pass through check."
            : "Regent: two king-steps per turn (the second step is mandatory and may return to the starting square). Royal — checkmating it wins the game, and it can never step into or pass through check.",
      };
    }
    case "Q":
      for (const [dr, dc] of ALL8) ray(markers, cr, cc, dr, dc, 3, "b");
      return { rows, cols, center, markers };
    case "R":
      for (const [dr, dc] of ORTHO) ray(markers, cr, cc, dr, dc, 3, "b");
      return { rows, cols, center, markers };
    case "B":
      for (const [dr, dc] of DIAG) ray(markers, cr, cc, dr, dc, 3, "b");
      return { rows, cols, center, markers };
    case "N":
      for (const [dr, dc] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]] as Array<[number, number]>)
        markers.push({ r: cr + dr, c: cc + dc, type: "b" });
      return { rows, cols, center, markers };
    case "P":
    case "S":
      // Pawn shown moving "up" (decreasing r). Forward 1 = move, forward 2 = move,
      // forward-diagonals = attack only.
      markers.push({ r: cr - 1, c: cc, type: "m" });
      markers.push({ r: cr - 2, c: cc, type: "m" });
      markers.push({ r: cr - 1, c: cc - 1, type: "a" });
      markers.push({ r: cr - 1, c: cc + 1, type: "a" });
      return { rows, cols, center, markers };
    case "A":
      // Archer: 1 king-step move OR melee capture (any of 8 adjacent squares),
      // OR a dash of exactly 2 squares in a straight line to an empty square,
      // OR diagonal-only ranged shot at exactly range 2 or 3 (archer stays in
      // place, arrow flies over any intervening pieces).
      for (const [dr, dc] of ALL8) markers.push({ r: cr + dr, c: cc + dc, type: "b" });
      for (const [dr, dc] of ORTHO) markers.push({ r: cr + dr * 2, c: cc + dc * 2, type: "m" });
      for (const [dr, dc] of DIAG) {
        markers.push({ r: cr + dr * 2, c: cc + dc * 2, type: "s" });
        markers.push({ r: cr + dr * 3, c: cc + dc * 3, type: "s" });
      }
      return { rows, cols, center, markers };

    case "M":
      // Necromancer: 1 diagonal, move only. Raises a fallen piece on any square beside it.
      for (const [dr, dc] of DIAG) markers.push({ r: cr + dr, c: cc + dc, type: "m" });
      for (const [dr, dc] of ALL8) markers.push({ r: cr + dr, c: cc + dc, type: "g" });
      return { rows, cols, center, markers, magic: "Raises a fallen piece" };
    case "Z": {
      // Assassin: every turn is a 3-step infiltration. There is NO single
      // king-step mode — the final landing is always ≥ 2 squares (Chebyshev)
      // from the start, so adjacent squares are unreachable.
      //   • first 2 landings must be empty (no jumping)
      //   • no revisits
      //   • 3 steps cannot all share the same direction (no straight line of 3)
      //   • each consecutive turn ≤ 90° (two compass slots)
      //   • capture only on step 3
      const DIRS_8: Array<[number, number]> = [
        [-1, 0], [-1, 1], [0, 1], [1, 1],
        [1, 0], [1, -1], [0, -1], [-1, -1],
      ];
      const turnOK = (a: number, b: number) => {
        const d = Math.abs(a - b);
        return d <= 2 || d >= 6;
      };
      const reachable = new Set<string>();
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
          if (!turnOK(i, j)) continue;
          for (let k = 0; k < 8; k++) {
            if (!turnOK(j, k)) continue;
            if (i === j && j === k) continue; // 3 identical = forbidden
            const [dr1, dc1] = DIRS_8[i];
            const [dr2, dc2] = DIRS_8[j];
            const [dr3, dc3] = DIRS_8[k];
            const p1 = `${dr1},${dc1}`;
            const p2 = `${dr1 + dr2},${dc1 + dc2}`;
            const fr = dr1 + dr2 + dr3;
            const fc = dc1 + dc2 + dc3;
            const p3 = `${fr},${fc}`;
            // No revisits (start = "0,0" implicit).
            const path = new Set(["0,0", p1, p2, p3]);
            if (path.size !== 4) continue;
            // Final landing must be at least 2 squares (Chebyshev) from start.
            if (Math.max(Math.abs(fr), Math.abs(fc)) <= 1) continue;
            reachable.add(p3);
          }
        }
      }
      for (const k of reachable) {
        const [dr, dc] = k.split(",").map(Number);
        markers.push({ r: cr + dr, c: cc + dc, type: "b" });
      }
      // Worked example: zig-zag N → NE → NW around a friendly Pawn to
      // capture a Rook two squares directly ahead. Step 2→3 is a 90° turn,
      // which is now legal.
      const scenario: Scenario = {
        rows: 5,
        cols: 5,
        self: { r: 3, c: 2 },
        friends: [{ r: 2, c: 2, id: "P" }],
        enemies: [{ r: 1, c: 2, id: "R" }],
        path: [
          { r: 2, c: 1 }, // step 1: NW
          { r: 1, c: 2 }, // step 2: NE (45° turn)
          { r: 1, c: 2 }, // placeholder — overwritten below
        ],
        caption:
          "Three king-steps per turn. The first two landings must be empty; capture only happens on step 3. Consecutive turns must stay within 90°, the three steps can't all go the same way, and the final square must be at least 2 squares from where you started — so adjacent squares are never reachable.",
      };
      // Better-shaped scenario: NW → N → NE (each turn = 45°) lands on a
      // square 2 NW + 0 from start? Use a clean curve: N → NE → NW.
      // Redefine path here so it actually matches the enemy on (1,2):
      // start (3,2) → (2,2) blocked by friend. Pick start (3,2):
      //   step1 NW → (2,1) empty
      //   step2 NE → (1,2) — but enemy sits there, can't land on step 2.
      // Swap enemy to (0,1) and walk NW → N → N? That's straight N+N (only 2
      // same dirs allowed). Use NW (idx 7) → N (0) → NE (1): turns 45° + 45°.
      //   (3,2) → (2,1) → (1,1) → (0,2).
      scenario.enemies = [{ r: 0, c: 2, id: "R" }];
      scenario.path = [
        { r: 2, c: 1 }, // step 1: NW
        { r: 1, c: 1 }, // step 2: N (45° turn)
        { r: 0, c: 2 }, // step 3: NE (45° turn) — captures the Rook
      ];
      return { rows, cols, center, markers, scenario };
    }




    case "W":
      // Wizard: diagonals like a bishop + orthogonal same-color squares (every other step).
      for (const [dr, dc] of DIAG) ray(markers, cr, cc, dr, dc, 3, "b");
      for (const [dr, dc] of ORTHO) {
        // same-colour squares = even step counts: 2.
        markers.push({ r: cr + dr * 2, c: cc + dc * 2, type: "b" });
      }
      return { rows, cols, center, markers };
    case "J": {
      // Juggernaut: 2-square titan. The pair sits SIDE-BY-SIDE (perpendicular
      // to its charge axis) and rolls forward, clearing BOTH columns in front
      // of it. Shift = slide the whole pair one square left/right (captures
      // any enemy on the destination cell). Charge = roll 1-5 forward,
      // trampling every enemy in either lane, stopping before friendlies.
      const rowsJ = 8;
      const colsJ = 5;
      const crJ = 6;          // back rank of the pair
      const ccLeft = 1;       // left half (anchor for the horizontal glyph)
      const ccRight = 2;      // right half
      const centerJ = [
        { r: crJ, c: ccLeft },  // [0] = anchor for the horizontal glyph
        { r: crJ, c: ccRight }, // [1] = paired half
      ];
      const m: Array<{ r: number; c: number; type: Marker }> = [];
      // Forward charge — both columns cleared each step, up to 5 squares.
      for (let k = 1; k <= 5; k++) {
        m.push({ r: crJ - k, c: ccLeft, type: "b" });
        m.push({ r: crJ - k, c: ccRight, type: "b" });
      }
      // Sideways slide — whole pair shifts one column. Destination cell can
      // be empty (shift) or hold an enemy (lateral capture) → "both".
      m.push({ r: crJ, c: ccLeft - 1, type: "b" });
      m.push({ r: crJ, c: ccRight + 1, type: "b" });
      return { rows: rowsJ, cols: colsJ, center: centerJ, markers: m };
    }

    case "D":
      return {
        rows,
        cols,
        center,
        markers: [
          // Takes an enemy beside it by moving there. Its breath reaches 2 squares, and it stays put.
          ...ALL8.flatMap(([dr, dc]) => [
            { r: cr + dr, c: cc + dc, type: "b" as Marker },
            { r: cr + dr * 2, c: cc + dc * 2, type: "s" as Marker },
          ]),
        ],
        note: "Flight: also move to ANY empty square on the board (non-capturing).",
      };
    case "X":
      return {
        rows: 3,
        cols: 3,
        center: [{ r: 1, c: 1 }],
        markers: [],
        note: "Immobile barricade. Drop from reserve onto any empty square; never moves.",
      };
    case "T":
      return {
        rows: 5,
        cols: 5,
        center: [{ r: 2, c: 2 }],
        markers: [
          { r: 0, c: 1, type: "g" },
          { r: 1, c: 4, type: "g" },
          { r: 4, c: 3, type: "g" },
        ],
        friends: [
          { r: 0, c: 1, id: "N" },
          { r: 1, c: 4, id: "R" },
          { r: 4, c: 3, id: "P" },
        ],
        magic: "Swaps places",
        note: "Cannot move or capture. Swap places with any one friendly piece anywhere on the board.",
      };
    case "Y": {
      // 3x3 with the Prism in the center; all 8 neighbors are the rainbow aura.
      const cr2 = 1, cc2 = 1;
      const m: Array<{ r: number; c: number; type: Marker }> = [];
      for (const [dr, dc] of ALL8) m.push({ r: cr2 + dr, c: cc2 + dc, type: "g" });
      return {
        rows: 3,
        cols: 3,
        center: [{ r: cr2, c: cc2 }],
        markers: m,
        magic: "Changes a piece's color",
        note: "Indestructible fixture. Any non-royal piece that ENTERS or PASSES through one of the 8 highlighted aura squares flips color. At end of every turn, non-royal pieces still in the aura flip again — walk converted pieces out next turn to keep them. Kings are immune.",
      };
    }
    default:
      return null;
  }
}

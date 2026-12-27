import { expect, test } from "bun:test";
import { buildDiagram } from "../src/components/chess/diagrams";
import { pseudoMovesFrom } from "../src/game/moves";
import { PIECE_LIBRARY } from "../src/game/pieces";
import { initialStateFromDesign } from "../src/game/rules";
import { standardDesign } from "../src/game/standard";
import type { GameState, Piece } from "../src/game/types";

const N = 11;
const MID = 5;
const empty = initialStateFromDesign({ ...standardDesign(), placements: [] });
/** The piece alone in the middle of a big board, with an enemy on one square if asked. */
const alone = (id: string, enemy?: [number, number]): GameState => {
  const board: (Piece | null)[][] = Array.from({ length: N }, () => Array(N).fill(null));
  board[MID][MID] = { id, color: "w" } as Piece;
  if (enemy) board[enemy[0]][enemy[1]] = { id: "R", color: "b" } as Piece;
  return { ...empty, registry: PIECE_LIBRARY, board, turn: "w" } as GameState;
};
const shots = new Set(["archerShoot", "dragonAttack"]);

/** Every square around it where it takes an enemy without moving there. */
function shootsAt(id: string) {
  const out: string[] = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      if (r === MID && c === MID) continue;
      const hits = pseudoMovesFrom(alone(id, [r, c]), { r: MID, c: MID });
      if (hits.some((m) => m.to.r === r && m.to.c === c && shots.has(m.kind ?? ""))) out.push(`${MID - r},${c - MID}`);
    }
  return out.sort();
}

for (const id of Object.keys(PIECE_LIBRARY)) {
  if (id === "J") continue; // two squares wide, and it doesn't shoot
  const diagram = buildDiagram(id);
  if (!diagram) continue;
  const at = diagram.center[0];
  const marked = (type: string) =>
    diagram.markers.filter((m) => m.type === type).map((m) => `${m.r - at.r},${m.c - at.c}`).sort();
  test(`the card for ${PIECE_LIBRARY[id].name} shows its shots, and only those, as shots`, () => {
    expect(marked("s")).toEqual(shootsAt(id));
  });
}

test("the Archer's card has its dash, and the Dragon takes what is beside it by moving there", () => {
  const land = (id: string, r: number, c: number) =>
    pseudoMovesFrom(alone(id), { r: MID, c: MID }).some((m) => m.to.r === MID - r && m.to.c === MID + c);
  const archer = buildDiagram("A")!;
  for (const m of archer.markers.filter((x) => x.type === "m")) expect(land("A", m.r - 3, m.c - 3)).toBe(true);
  expect(archer.markers.filter((x) => x.type === "m")).toHaveLength(4);
  expect(buildDiagram("D")!.markers.filter((x) => x.type === "b")).toHaveLength(8);
});

test("the King's Hand shows both of its steps", () => {
  expect(buildDiagram("H")!.markers).toHaveLength(24);
});

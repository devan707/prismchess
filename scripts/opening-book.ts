/**
 * Packs the opening list of lichess-org/chess-openings into src/game/chess/openings.ts.
 * That list is CC0, so anyone may use it for anything. To refresh it, download
 * a.tsv to e.tsv from https://github.com/lichess-org/chess-openings and run
 *   bun scripts/opening-book.ts <folder with the five files>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { squareName } from "../src/game/board";
import { allLegalMoves } from "../src/game/moves";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import { standardDesign } from "../src/game/standard";
import { toSan } from "../src/game/chess/notation";
import type { GameState } from "../src/game/types";

const SQUARES = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
interface Node {
  state: GameState;
  next: Map<string, Node>;
  named: Map<string, Node>;
}
const root: Node = {
  state: initialStateFromDesign(standardDesign()),
  next: new Map(),
  named: new Map(),
};

let lines = 0;
let positions = 0;
for (const volume of "abcde") {
  const rows = readFileSync(join(process.argv[2], `${volume}.tsv`), "utf8")
    .trim()
    .split("\n")
    .slice(1);
  for (const row of rows) {
    let at = root;
    for (const san of row
      .split("\t")[2]
      .replace(/\d+\.+\s*/g, "")
      .trim()
      .split(/\s+/)) {
      const known = at.named.get(san);
      if (known) {
        at = known;
        continue;
      }
      const m = allLegalMoves(at.state).find(
        (x) =>
          (x.kind === "castle" || san.includes(squareName(x.to))) && toSan(at.state, x) === san,
      );
      if (!m || !m.from || m.promotion) throw new Error(`can't read ${san} in ${row}`);
      const key = SQUARES[m.from.r * 8 + m.from.c] + SQUARES[m.to.r * 8 + m.to.c];
      if (!at.next.has(key)) {
        at.next.set(key, { state: applyMove(at.state, m), next: new Map(), named: new Map() });
        positions++;
      }
      at.named.set(san, at.next.get(key)!);
      at = at.next.get(key)!;
    }
    lines++;
  }
}

// Each move is two letters, from and to. "." goes back one move.
const pack = (n: Node): string =>
  [...n.next].map(([key, child]) => `${key}${pack(child)}.`).join("");
const text = pack(root).replace(/\.+$/, "");
writeFileSync(
  join(import.meta.dir, "../src/game/chess/openings.ts"),
  `// Made by scripts/opening-book.ts. Don't edit by hand.
// ${lines} named openings from https://github.com/lichess-org/chess-openings (CC0, public domain).
export const OPENINGS =
  "${text}";
`,
);
console.log(`${lines} openings, ${positions} moves, ${text.length} bytes`);

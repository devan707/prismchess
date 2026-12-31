// Test copy only: the Wizard's stand-in for a whole game. A few plain words change normal chess, or the game that's there.
import { PIECE_LIBRARY } from "../src/game/pieces";

type Row = string[];
type G = { name: string; about: string; size: [number, number]; rows: Row[]; black: Row[] | null; beside: unknown; gone: unknown; pieces: { id: string; name: string; structure?: boolean; king?: boolean; lines?: unknown[] }[]; missing: string | null };
const P = (n: number) => Array<string>(n).fill("P");
const chess = (): G => ({ name: "My Game", about: "", size: [8, 8], rows: [["R", "N", "B", "Q", "K", "B", "N", "R"], P(8)], black: null, beside: null, gone: null, pieces: [], missing: null });
const one = (w: string) => w.toLowerCase().replace(/ves$/, "f").replace(/men$/, "man").replace(/ies$/, "y").replace(/([^s])s$/, "$1");
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

export default function readGame(prompt: string): string {
  const text = (JSON.parse(/The player's wish for a game: (".*")/s.exec(prompt)?.[1]?.split("\n")[0] ?? '""') as string).toLowerCase();
  const now = /^The game now: (\{.*\})$/m.exec(prompt)?.[1], g: G = now ? JSON.parse(now) : chess();
  const known = (w: string) => Object.values(PIECE_LIBRARY).find((d) => d.name.toLowerCase() === w)?.id ?? g.pieces.find((p) => p.name.toLowerCase() === w)?.id;
  const make = (w: string) => {
    const id = known(w);
    if (id) return id;
    const n = `n${g.pieces.length + 1}`;
    g.pieces.push({ id: n, name: cap(w), structure: false, lines: [{ k: "own", v: { far: "2", dir: "all", jump: "yes" } }, ...(/freez|snow|ice/.test(text) ? [{ k: "magic", v: { does: "freeze", far: "near", often: "5" } }] : [])] });
    return n;
  };
  const said: string[] = [];
  for (const m of text.matchAll(/([a-z]+) (?:instead of|in place of|for) (?:the |a |all )?([a-z]+)/g)) {
    const to = make(one(m[1])), from = known(one(m[2]));
    if (!from) continue;
    const swap = (rows: Row[]) => rows.map((r) => r.map((x) => (x === from ? to : x)));
    g.rows = swap(g.rows); if (g.black) g.black = swap(g.black);
    said.push(`${cap(one(m[1]))}s in place of ${one(m[2])}s.`);
  }
  if (/\bsmall|quick|tiny/.test(text) && !now) { g.size = [6, 6]; g.rows = [g.rows[0].slice(1, 7), P(6)]; said.push("A small board."); }
  if (/king to the (middle|center)|first to|dice|three players/.test(text)) g.missing = text;
  if (!now && (!said.length || (said.length === 1 && said[0].startsWith("A small") && / with /.test(text)))) { const w = one(/\b(?:with|of|only) (?:an? |the |some )?([a-z]{3,})/.exec(text)?.[1] ?? "guard"); const id = make(w); g.rows[0] = g.rows[0].map((x) => (x === "B" ? id : x)); said.push(`${cap(w)}s in place of Bishops.`); }
  const called = /(?:call it|name it) (.+)$/.exec(text)?.[1];
  if (called) g.name = called.split(" ").map(cap).join(" "); else if (!now) g.name = `${cap(one(text.match(/[a-z]{4,}/g)?.find((w) => !/chess|with|game|instead/.test(w)) ?? "new"))} Chess`;
  if (said.length) g.about = `Chess with changes: ${said.join(" ")}`;
  return JSON.stringify(g);
}

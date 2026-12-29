/** What the Wizard asks back about a whole game. As with a piece, every answer carries what it changes. */
import { checkGame, gameAsAnswer, honest } from "./game-wish";
import { PIECE_LIBRARY } from "./pieces";
import { isAbility, isWay, linesOf } from "./sentences";
import { answered, openAsks, type Answer, type Ask } from "./talk";
import type { Design, PieceId } from "./types";
import { saidIn } from "./wish";

export interface GameAnswer {
  say: string;
  /** Every one of these becomes the other. */
  swap?: Record<PieceId, PieceId>;
  /** Rows on the board. */
  tall?: number;
  /** Beside the board, for each side. */
  beside?: Record<PieceId, number>;
  /** Rules that change, the way he writes them. The others stay. */
  rules?: Record<string, unknown>;
  /** A change to one piece of the game's own. */
  piece?: PieceId;
  change?: Answer;
  /** The game in a sentence, once it's like this. */
  about?: string;
}
export type GameAsk = Ask<GameAnswer>;

export const GAME_ASK_WORDS = `"asks": what you'd ask them back, at most 3, the most important first, or []. Only what they left open and what really changes the game. Each is
  {"q": a short question, "answers": [2 to 4 of {"say": one to four words, and what it changes in your answer above: nothing for how it is now, or "swap": {"id on the board": "id that stands there instead"}, or "tall": number of rows, or "beside": {id: how many each side puts down}, or "rules": {the ones that change, null for one that goes away}, "about": the game in one or two sentences once it's like this}], "pick": index of the one you'd choose, which is how you made it}`;

/** The game with this answer in it, or why it can't be. */
export function gameAnswered(design: Design, name: string, about: string | undefined, a: GameAnswer): { design: Design; about?: string } | string {
  if (!a.swap && !a.tall && !a.beside && !a.change && !a.rules) return { design, about: a.about ?? about };
  let from = design;
  if (a.change) {
    const def = design.customPieces.find((d) => d.id === a.piece);
    const lines = def && answered(linesOf(def).lines, a.change);
    if (!lines) return "That doesn't fit any more.";
    const raw = gameAsAnswer(design, name, about);
    const got = checkGame({ ...raw, pieces: raw.pieces.map((p) => (p.id === a.piece ? { id: p.id, name: p.name, king: p.king, lines: lines.map(({ k, v, steps }) => ({ k, v, steps })) } : p)) }, design);
    if (typeof got === "string") return got;
    from = got.design;
  }
  const raw = gameAsAnswer(from, name, about);
  const swap = (rows: string[][] | null) => rows && rows.map((r) => r.map((x) => a.swap?.[x] ?? x));
  const got = checkGame({
    ...raw, rows: swap(raw.rows), black: swap(raw.black), size: [a.tall ?? raw.size[0], raw.size[1]],
    ...(a.rules ? { rules: { ...raw.rules, ...a.rules } } : {}),
    ...(a.beside ? { beside: { ...raw.beside, ...a.beside }, ...("besideBlack" in raw ? { besideBlack: { ...raw.besideBlack, ...a.beside } } : {}) } : {}),
  }, from);
  if (typeof got === "string") return got;
  // Looks and pictures of what's there stay as they are.
  return { design: got.design, about: a.about ?? (a.swap || a.rules ? undefined : about) };
}

/** The questions in his answer that make sense for this game. `ids` are the names he gave to new pieces. */
export function gameAsksFrom(raw: unknown, design: Design, ids: Map<string, PieceId>, missing?: string): GameAsk[] {
  if (!Array.isArray(raw)) return [];
  const own = new Set(design.customPieces.map((d) => d.id)), stood = new Set(design.placements.map((p) => p.pieceId));
  const real = (x: string) => { const id = ids.get(x) ?? x; return PIECE_LIBRARY[id] || own.has(id) ? id : undefined; };
  const pairs = <T,>(x: unknown, value: (v: unknown) => T | undefined): Record<PieceId, T> | undefined => {
    if (!x || typeof x !== "object") return undefined;
    const got = Object.entries(x).flatMap(([k, v]) => { const id = real(k), to = value(v); return id && to !== undefined ? [[id, to] as const] : []; });
    return got.length ? Object.fromEntries(got) : undefined;
  };
  return raw.flatMap((x): GameAsk[] => {
    const a = x as { q?: unknown; answers?: unknown; pick?: unknown } | null;
    if (typeof a?.q !== "string" || !a.q.trim() || !Array.isArray(a.answers)) return [];
    // Nothing to ask about what the game can't do anyway.
    if (!honest(a.q, missing)) return [];
    let still = 0;
    const answers = a.answers.flatMap((y): GameAnswer[] => {
      const b = y as { say?: unknown; swap?: unknown; tall?: unknown; beside?: unknown; rules?: unknown; about?: unknown } | null;
      if (typeof b?.say !== "string" || !b.say.trim()) return [];
      const swap = pairs(b.swap, (v) => real(String(v))), beside = pairs(b.beside, (v) => (Number(v) >= 0 && Number(v) <= 16 ? Math.floor(Number(v)) : undefined));
      const about = typeof b.about === "string" ? honest(b.about.trim().slice(0, 300), missing) : undefined;
      const tall = Number.isInteger(b.tall) && (b.tall as number) !== design.rows ? (b.tall as number) : undefined;
      // An answer that was to change something we can't change isn't offered as if it did nothing.
      if ((b.swap && (!swap || !Object.keys(swap).some((id) => stood.has(id)))) || (b.beside && !beside)) return [];
      const rules = b.rules && typeof b.rules === "object" && !Array.isArray(b.rules) && Object.keys(b.rules).length ? (b.rules as Record<string, unknown>) : undefined;
      if (!swap && !beside && !tall && !rules && still++) return [];
      return [{ say: b.say.trim().slice(0, 40), ...(swap ? { swap } : {}), ...(beside ? { beside } : {}), ...(tall ? { tall } : {}), ...(rules ? { rules } : {}), ...(about ? { about } : {}) }];
    }).slice(0, 4);
    const pick = Math.round(Number(a.pick));
    return answers.length > 1 ? [{ q: a.q.trim().slice(0, 90), pick: pick >= 0 && pick < answers.length ? pick : 0, answers }] : [];
  }).slice(0, 3);
}

/** What's worth asking about a new game when he had no questions himself: the new piece in it, and room. */
export function openGameAsks(design: Design, text: string, fresh: PieceId[]): GameAsk[] {
  const said = saidIn(text), out: GameAsk[] = [];
  const def = design.customPieces.find((d) => d.id === fresh[0]);
  if (def) {
    const { lines, structure } = linesOf(def);
    if (!structure && lines.every((l) => isWay(l) || isAbility(l))) for (const a of openAsks(lines, { ...said, moves: said.moves && fresh.length === 1 && /\bmoves?|jumps?\b/i.test(text) }).filter((x) => !/where does it go\?$/i.test(x.q))) {
      out.push({ ...a, q: a.q.replace(/^How does it move\?$/, `How does the ${def.name} move?`).replace(/^When it /, `When the ${def.name} `), answers: a.answers.map((x) => ({ say: x.say, piece: def.id, change: x })) });
    }
  }
  const { rows } = design, between = rows - new Set(design.placements.map((p) => p.r)).size;
  if (!/\b(big|bigger|small|smaller|tiny|quick|large|wide|tall|long|short|\d+ ?(x|by) ?\d+)\b/i.test(text) && rows === 8 && design.cols === 8 && between === 4) {
    out.push({ q: "How much room between the sides?", pick: 0, answers: [{ say: "Like normal chess" }, { say: "2 rows more", tall: 10 }, { say: "4 rows more", tall: 12 }] });
  }
  return out.slice(0, 3);
}

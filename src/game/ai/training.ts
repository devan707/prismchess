/** What practice taught the computer about each game, kept on this device. `practice-run.ts` fills it in. */
import type { Design, PieceDef } from "../types";
import { normalizeLearned, type Learned } from "./learned";
import type { Replies } from "./losses";
import { cleanOfficial, officialFor, type Official } from "./official";
import type { Sample } from "./practice";
import { cleanFace, cleanName, cleanStyle, STYLES, withStyle, type PlayStyle } from "./style";
import { edgeFrom, type Tally } from "./verdict";

export interface Training {
  /** The board it practiced on. Moving a piece starts the counts again, but keeps what was learned. */
  board: string;
  /** What practice has proven. Null until something has. */
  learned: Learned | null;
  /** How the version in use did against the one before it, in points out of 100. */
  proof: { score: number; games: number } | null;
  /** Times in a row that a new version was no better. */
  misses: number;
  sides: { w: number; b: number; d: number };
  plies: number;
  /** Practice games to learn from. */
  samples: Sample[];
  /** The new version being tested, if there is one. */
  test: { learned: Learned; tally: Tally } | null;
  /** Better moves for positions it lost from, and how many lost games they came from. */
  replies: Replies;
  losses: number;
  /** How fast this device plays: games, and the seconds they took. */
  speed: { games: number; seconds: number };
  done: boolean;
  /** How often practice made it better. It starts at level 1, and each time is a level. */
  level: number;
  /** What the player calls it. */
  name?: string;
  /** Its picture. */
  face?: string;
  /** How the player wants it to play. Null is the way it came. */
  style: PlayStyle | null;
  /** When it last changed, and when practice was last forgotten, so two devices can tell which is newer. */
  at: number;
  forgot: number;
}

const PREFIX = "menagerie.ai.training.v1:";

export const freshTraining = (board: string): Training => ({
  board,
  learned: null,
  proof: null,
  misses: 0,
  sides: { w: 0, b: 0, d: 0 },
  plies: 0,
  samples: [],
  test: null,
  replies: {},
  losses: 0,
  speed: { games: 0, seconds: 0 },
  done: false,
  level: 0,
  style: null,
  at: 0,
  forgot: 0,
});

/** The database keeps a design's fields in its own order, so they're put in one order first. */
const inOrder = (_key: string, v: unknown) =>
  v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
    : v;

/** Where every piece starts and how each one moves, as a short code. */
export function boardCode(design: Design): string {
  const rules = (design.customPieces ?? []).map((p: PieceDef) => [
    p.id,
    p.movement,
    p.capture,
    p.rangedCapture,
    p.options,
    p.special,
    p.royal,
    p.facesForward,
    p.immobile,
    ...(p.power || p.promotes ? [p.power, p.promotes] : []),
    ...(p.abilities?.length || p.falls || p.turnsOnly ? [p.abilities, p.falls, p.turnsOnly] : []),
  ]);
  const text = JSON.stringify(
    [
      design.rows,
      design.cols,
      design.placements.map((p) => `${p.color}${p.pieceId}${p.r},${p.c}`).sort(),
      design.reserves,
      rules,
      ...(design.squares?.length ? [design.squares] : []),
      ...(design.rules ? [design.rules] : []),
    ],
    inOrder,
  );
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function read(id: string): Training | null {
  if (typeof window === "undefined") return null;
  try {
    const x = JSON.parse(window.localStorage.getItem(PREFIX + id) ?? "null") as Training | null;
    if (!x || typeof x.board !== "string") return null;
    return {
      ...freshTraining(x.board),
      ...x,
      learned: normalizeLearned(x.learned),
      samples: Array.isArray(x.samples) ? x.samples : [],
      level: x.level ?? (x.learned && x.proof ? 1 : 0),
      style: cleanStyle(x.style),
      name: cleanName(x.name),
      face: cleanFace(x.face),
    };
  } catch {
    return null;
  }
}

export function saveTraining(id: string, now: Training, at = Date.now()): void {
  if (typeof window === "undefined") return;
  const t = { ...now, at };
  const put = (x: Training) => window.localStorage.setItem(PREFIX + id, JSON.stringify(x));
  try {
    put(t);
  } catch {
    // No room for the games themselves, so keep what they taught.
    try {
      put({ ...t, samples: [] });
    } catch {
      /* storage is blocked: practice still counts until the page closes */
    }
  }
}

/** What's known about this game on this board. */
export function loadTraining(id: string, design: Design): Training {
  const board = boardCode(design);
  const t = read(id);
  if (!t) return freshTraining(board);
  if (t.board === board) return t;
  // Old positions can't come up on a changed board more than by chance, and those still count.
  const { learned, proof, replies, losses, level, style, name, face, at, forgot } = t;
  return { ...freshTraining(board), learned, proof, replies, losses, level, style, name, face, at, forgot };
}

/**
 * What the computer uses in a game. A player's own copy comes first, then the
 * opponent that shipped with the game, if it was trained on this very board.
 */
export function learnedFor(
  id: string,
  design?: Design,
): Pick<Training, "learned" | "replies" | "losses"> {
  const own = read(id);
  const came = officialFor(id);
  const official = came && (!design || came.board === boardCode(design)) ? came : null;
  return {
    learned: withStyle(own?.learned ?? official?.learned ?? null, own?.style ?? official?.style),
    replies: { ...official?.replies, ...own?.replies },
    losses: own?.losses ?? 0,
  };
}

/** What to call it: the player's own name for it, or the one it came with. */
export const opponentName = (id: string): string | undefined => read(id)?.name ?? officialFor(id)?.name;

/** Its picture, the same way. */
export const opponentFace = (id: string): string | undefined => read(id)?.face ?? officialFor(id)?.face;

/** The same without its style. Practice improves this part, and is played in the style. */
export function knowsFor(id: string, design: Design): { learned: Learned | null; style: PlayStyle | null } {
  const own = read(id), came = officialFor(id), official = came?.board === boardCode(design) ? came : null;
  return { learned: own?.learned ?? official?.learned ?? null, style: own?.style ?? official?.style ?? null };
}

/** What goes to the player's account: everything but the practice games themselves. */
export const forAccount = (t: Training) => ({ ...t, samples: [], test: null });

/** Anything from the network goes through here. */
export function cleanTraining(x: unknown): Training | null {
  if (!x || typeof x !== "object") return null;
  const t = x as Partial<Training>, board = typeof t.board === "string" && t.board.length <= 20 ? t.board : null;
  if (!board) return null;
  const n = (v: unknown, most = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : 0);
  const same = cleanOfficial({ ...t, board, games: 0 }), name = cleanName(t.name), face = cleanFace(t.face);
  return {
    ...freshTraining(board), ...(name ? { name } : {}), ...(face ? { face } : {}), learned: normalizeLearned(t.learned), proof: same?.proof ?? null, replies: same?.replies ?? {}, style: cleanStyle(t.style),
    misses: n(t.misses, 99), sides: { w: n(t.sides?.w), b: n(t.sides?.b), d: n(t.sides?.d) }, plies: n(t.plies), losses: n(t.losses, 1e6),
    speed: { games: n(t.speed?.games), seconds: n(t.speed?.seconds) }, done: t.done === true, level: Math.round(n(t.level, 999)), at: n(t.at, 1e14), forgot: n(t.forgot, 1e14),
  };
}

/** One opponent from two devices. The higher level counts, unless the other one was told to forget after that. */
export function mergeTraining(a: Training, b: Training): Training {
  const first = a.forgot > b.at ? a : b.forgot > a.at ? b : a.level !== b.level ? (a.level > b.level ? a : b) : a.at >= b.at ? a : b;
  const other = first === a ? b : a, newer = a.at >= b.at ? a : b;
  return {
    ...first, style: newer.style, name: newer.name, face: newer.face,
    replies: { ...other.replies, ...first.replies }, losses: Math.max(a.losses, b.losses), at: Math.max(a.at, b.at), forgot: Math.max(a.forgot, b.forgot),
    samples: first.samples.length || other.board !== first.board || first.forgot > other.at ? first.samples : other.samples,
  };
}

/**
 * Saving or sharing a game takes its training along. Saving over a game that has trained more
 * on this same board keeps that training, and nothing learned from a lost game is dropped.
 */
export function copyTraining(from: string, to: string): void {
  const t = read(from);
  if (!t || !(t.learned || t.speed.games || t.losses || t.style || t.name || t.face)) return;
  const there = read(to);
  if (!there) return saveTraining(to, t);
  const ahead =
    there.board === t.board &&
    (t.learned ? !!there.learned && there.speed.games > t.speed.games : !!there.learned);
  saveTraining(to, {
    ...(ahead ? there : t),
    learned: ahead ? there.learned : (t.learned ?? there.learned),
    proof: ahead ? there.proof : t.learned ? t.proof : there.proof,
    level: ahead || !t.learned ? there.level : t.level,
    style: t.style ?? there.style,
    name: t.name ?? there.name,
    face: t.face ?? there.face,
    replies: { ...there.replies, ...t.replies },
    losses: Math.max(there.losses, t.losses),
  });
}

export function forgetTraining(id: string): void {
  try {
    window.localStorage.removeItem(PREFIX + id);
  } catch {
    /* storage is blocked, so nothing was kept */
  }
}

/** Drops practice, and keeps what it remembers from games people beat it in. */
export function forgetPractice(id: string): void {
  const t = read(id);
  if (t) saveTraining(id, { ...freshTraining(t.board), replies: t.replies, losses: t.losses, style: t.style, name: t.name, face: t.face, forgot: Date.now() });
}

// ── In words ───────────────────────────────────────────────────────────────

/** Whether one side has an edge, in a sentence. Says so when it can't tell yet. */
export function edgeInWords(t: Training): string {
  const e = edgeFrom(t.sides);
  if (e.games < 60) return "Not enough games yet to say if one side has an edge.";
  const white = Math.round(e.white * 100),
    give = Math.max(1, Math.round(e.give * 100));
  const range = `White scores ${white} out of 100, give or take ${give}.`;
  if (e.white - e.give > 0.5) {
    if (white >= 60) return `White has a real edge. ${range}`;
    return `White does a little better, which is normal for the side that moves first. ${range}`;
  }
  if (e.white + e.give < 0.5) return `Black has an edge, even though White moves first. ${range}`;
  return `Neither side has a clear edge. ${range}`;
}

/** What practice did for the computer, in a sentence. Empty while there's nothing to say. */
export function resultInWords(t: Training): string {
  if (t.learned && t.proof)
    return `Yes. After practice it scored ${t.proof.score} out of 100 against how it played before, over ${t.proof.games} games. It plays that way from now on.`;
  if (t.done)
    return "No. What it learned didn't win more games, so it plays the way it did before. That's common on boards with mostly ordinary pieces.";
  if (t.misses) return "Not yet. The first thing it tried didn't win more games, so it dropped it.";
  return "";
}

/** How long games last and how often they are drawn. */
export function lengthInWords(t: Training): string {
  const e = edgeFrom(t.sides);
  if (!e.games) return "";
  const moves = Math.max(1, Math.round(t.plies / e.games / 2));
  const draws = Math.round((100 * e.draws) / e.games);
  return `Games last about ${moves} moves each, and ${draws} in 100 are draws.`;
}

const games = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "game" : "games"}`;

/** How it likes to play, in a sentence. */
export const styleInWords = (style: PlayStyle | null | undefined): string => (style?.id === "own" ? style.says : STYLES.find((s) => s.id === style?.id)?.line) ?? "";

/** Who a player is about to face, in a sentence or two. It can always be played as it is. */
export function opponentInWords(own: Training, official: Official | null): string {
  const style = own.style ?? official?.style;
  return [
    "Ready to play.",
    own.learned ? `You trained it up to level ${own.level + 1}.` : official?.learned ? "It comes trained for this game." : "",
    style && style.id !== "even" ? styleInWords(style) : "",
    own.losses ? `It learned from ${games(own.losses)} you won.` : "",
  ].filter(Boolean).join(" ");
}

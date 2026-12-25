import { designKey, withoutSpares } from "@/game/design-key";
import { BUILTIN_GAMES, loadSavedGames, type SavedGame } from "@/game/library";
import { specialPieces, type GameTutorial } from "@/game/tutorials";
import type { Design } from "@/game/types";
import { getAccountUser } from "@/lib/guest";
import type { PlayableGame } from "@/lib/playable";
import { isShared } from "@/lib/post.functions";
import { listMyPublishedGames } from "@/lib/social.functions";

/** Offering to share a game someone made. Saving keeps it on their device, and most makers
 *  never notice that nobody else can see it.
 *
 *  One "Not now" is enough: a game is asked about once, wherever that was. The box on an open
 *  challenge is the exception: turning it off leaves one more ask, after that game. */
export interface MyGame {
  name: string;
  description?: string;
  design: Design;
  tutorial?: GameTutorial;
  /** Its copy on this device. */
  savedId?: string;
  sharedId?: string;
  /** The game it was made from, for the credit. */
  remixedFromId?: string | null;
}

export const savedAsMine = (g: SavedGame): MyGame => ({
  name: g.name, description: g.description, design: g.design, tutorial: g.tutorial, savedId: g.id, sharedId: g.sharedId, remixedFromId: g.remixedFromId,
});

/** The game on the board or about to be, when this player made it. Null for ours and other people's. */
export function mineOf(g: Pick<PlayableGame, "id" | "name" | "description" | "design" | "tutorial" | "savedId" | "remixedFromId"> | null | undefined): MyGame | null {
  if (!g || !/^(saved|draft):/.test(g.id)) return null;
  const savedId = g.id.startsWith("saved:") ? g.id.slice(6) : g.savedId;
  const saved = savedId ? loadSavedGames().find((x) => x.id === savedId) : undefined;
  return {
    name: g.name, description: g.description, design: g.design, tutorial: g.tutorial,
    savedId: saved?.id, sharedId: saved?.sharedId, remixedFromId: g.remixedFromId ?? saved?.remixedFromId,
  };
}

/** The saved game with this very board. */
export function mineWithBoard(design: Design): MyGame | null {
  const key = keyOf(design);
  const g = loadSavedGames().find((x) => keyOf(x.design) === key);
  return g ? savedAsMine(g) : null;
}

const keyOf = (d: Design) => designKey(withoutSpares(d));

// ── What they answered, on this device ──────────────────────────────────────
/** done: asked, or shared. later: they turned the box off, so one more ask after that game. */
export type Answer = "done" | "later";
const KEY = "pc:shareAsks";
const KEEP = 300;

function short(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}${text.length.toString(36)}`;
}
/** Known by its saved copy, which keeps its id as it changes, and by its board, which it has before it's saved. */
export const namesOf = (g: MyGame) => [...(g.savedId ? [`saved:${g.savedId}`] : []), `board:${short(keyOf(g.design))}`];

function answers(): Record<string, Answer> {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Answer>) ?? {}; } catch { return {}; }
}
export function answerFor(g: MyGame): Answer | undefined {
  const all = answers();
  const found = namesOf(g).map((n) => all[n]).filter(Boolean);
  return found.includes("done") ? "done" : found[0];
}
export function noteAnswer(g: MyGame, answer: Answer) {
  const all = Object.entries(answers()).filter(([n]) => !namesOf(g).includes(n));
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...all, ...namesOf(g).map((n) => [n, answer] as const)].slice(-KEEP)))); } catch { /* storage blocked */ }
}

/** Whether there is anything to offer: it's theirs, it's a game of its own, and nobody has it yet. */
export async function mayShare(g: MyGame): Promise<boolean> {
  if (g.sharedId) return false;
  const key = keyOf(g.design);
  if (BUILTIN_GAMES.some((b) => keyOf(b.build()) === key)) return false;
  // One name each: a changed version of a shared game updates that one, from its Edit.
  if (await getAccountUser()) {
    const name = g.name.trim().toLowerCase();
    if ((await listMyPublishedGames()).some((x) => x.name.trim().toLowerCase() === name)) return false;
  }
  return !(await isShared({ data: { design: g.design as unknown as Record<string, unknown> } }));
}

/** A line about it for someone who wrote none. The game needs one to be shared. */
export function aboutOf(g: Pick<MyGame, "description" | "design">): string {
  const own = g.description?.trim();
  if (own) return own;
  const { rows, cols } = g.design;
  const names = [...new Set(specialPieces(g.design).map((p) => p.name))].slice(0, 3);
  return `Chess on ${rows === 8 || rows === 11 ? "an" : "a"} ${rows}×${cols} board${names.length ? ` with the ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]}` : ""}.`;
}

// ── Online games with a board of their own ──────────────────────────────────
const HOSTED = "pc:hostedOwn";
/** This online game was started with a game they made, so the ask can come when it ends. */
export function noteHosted(matchId: string, g: MyGame) {
  try {
    const all = Object.entries(JSON.parse(localStorage.getItem(HOSTED) ?? "{}") as Record<string, string>).slice(-29);
    localStorage.setItem(HOSTED, JSON.stringify(Object.fromEntries([...all, [matchId, g.savedId ?? ""]])));
  } catch { /* storage blocked */ }
}
/** The game they made and brought to this online game. */
export function hostedGame(matchId: string, match: { design_name: string; design: Design }): MyGame | null {
  let savedId: string | undefined;
  try { savedId = (JSON.parse(localStorage.getItem(HOSTED) ?? "{}") as Record<string, string>)[matchId]; } catch { /* storage blocked */ }
  if (savedId === undefined) return null;
  const saved = loadSavedGames().find((g) => g.id === savedId);
  return saved ? savedAsMine(saved) : { name: match.design_name, design: match.design };
}

const NEXT = "pc:shareNext";
/** They went to sign in so they could share the game in the editor. Reading it answers once. */
export function shareNext(on?: true): boolean {
  try {
    if (on) { sessionStorage.setItem(NEXT, "1"); return true; }
    const was = sessionStorage.getItem(NEXT) === "1";
    sessionStorage.removeItem(NEXT);
    return was;
  } catch { return false; }
}

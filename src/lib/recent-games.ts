import { loadCurrentMeta, saveCurrentMeta, saveDesign } from "@/game/design";
import { BUILTIN_GAMES, loadSavedGames, tutorialForBuiltin, tutorialForSaved, type GameType } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";

// The games played on this device. A game against the computer isn't kept when
// someone leaves it, so Home offers to play it again, not to carry on.
const KEY = "pc:recentGames";
const FINISHED_KEY = "pc:finishedGame";
const KEEP = 12;

/** `id` is the one a started game carries: builtin:…, saved:… or published:… */
export interface RecentGame {
  id: string;
  name: string;
}

export function recentGames(): RecentGame[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((g) => typeof g?.id === "string" && typeof g?.name === "string") : [];
  } catch {
    return [];
  }
}

function keep(list: RecentGame[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, KEEP))); } catch { /* private mode */ }
}

/** Call once the first move is played, so a look at the board doesn't count. */
export function notePlaying() {
  const meta = loadCurrentMeta();
  if (meta) keep([{ id: meta.id, name: meta.name }, ...recentGames().filter((g) => g.id !== meta.id)]);
}

export function forgetGame(id: string) {
  keep(recentGames().filter((g) => g.id !== id));
}

/** Someone reached the end of a game here, against anyone. */
export function noteFinished() {
  try { localStorage.setItem(FINISHED_KEY, "1"); } catch { /* private mode */ }
}
export function hasFinishedGame(): boolean {
  try { return localStorage.getItem(FINISHED_KEY) === "1"; } catch { return false; }
}

/** Puts a built-in game on the board. Go to /play next. */
export function setUpBuiltin(g: GameType) {
  saveDesign(g.build());
  saveCurrentMeta({ id: `builtin:${g.id}`, name: g.name, description: g.description, tutorial: tutorialForBuiltin(g) });
}

/** Puts a game on the board again. Answers the page to open, or null when it's gone. */
export async function setUpAgain(id: string): Promise<"/play" | "/chess" | null> {
  const [kind, rest] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
  if (kind === "builtin") {
    if (rest === STANDARD_ID) return "/chess"; // it asks who, how strong and how fast
    const g = BUILTIN_GAMES.find((x) => x.id === rest);
    if (!g) return null;
    setUpBuiltin(g);
    return "/play";
  }
  if (kind === "saved") {
    const g = loadSavedGames().find((x) => x.id === rest);
    if (!g) return null;
    saveDesign(g.design);
    saveCurrentMeta({ id, name: g.name, description: g.description, tutorial: tutorialForSaved(g) });
    return "/play";
  }
  const { loadPublished } = await import("@/lib/play-published");
  return kind === "published" && (await loadPublished(rest)) ? "/play" : null;
}

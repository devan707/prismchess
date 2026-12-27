import { loadCurrentMeta } from "@/game/design";
import { boxMayAskAgain } from "@/lib/prompt-turn";

// The games played on this device. A game against the computer, or with both
// sides here, isn't kept when someone leaves it, so Home offers to play it again, not to carry on.
const KEY = "pc:recentGames";
const FINISHED_KEY = "pc:finishedGame";
const LETTER_KEY = "pc:letterDue";
const KEEP = 12;

/** `id` is the one a started game carries: builtin:…, saved:… or published:… */
export interface RecentGame {
  id: string;
  name: string;
  /** Both sides were played here. */
  both?: boolean;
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
export function notePlaying(both = false) {
  const meta = loadCurrentMeta();
  // A board from the sandbox or the forum can't be found again later.
  if (meta && /^(builtin|saved|published):/.test(meta.id)) keep([{ id: meta.id, name: meta.name, ...(both ? { both } : {}) }, ...recentGames().filter((g) => g.id !== meta.id)]);
}

export function forgetGame(id: string) {
  keep(recentGames().filter((g) => g.id !== id));
}

/** Someone reached the end of a game here, against anyone. */
export function noteFinished() {
  try {
    // The welcome letter comes after someone's first game. A player who had finished one
    // before the letter waited for that isn't new, so it doesn't come up for them.
    if (!hasFinishedGame()) {
      localStorage.setItem(LETTER_KEY, "1");
      boxMayAskAgain();
    }
    localStorage.setItem(FINISHED_KEY, "1");
  } catch { /* private mode */ }
}
/** The first game here was finished since the letter started waiting for one. */
export function finishedFirstGame(): boolean {
  try { return localStorage.getItem(LETTER_KEY) === "1"; } catch { return false; }
}
export function hasFinishedGame(): boolean {
  try { return localStorage.getItem(FINISHED_KEY) === "1"; } catch { return false; }
}

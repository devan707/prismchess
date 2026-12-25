import { recentGames } from "@/lib/recent-games";

const KEY = "tutorials:seen";

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? (list as string[]) : [];
  } catch {
    return [];
  }
}

export function hasSeenTutorial(gameId: string): boolean {
  return read().includes(gameId);
}

export function markTutorialSeen(gameId: string) {
  if (typeof window === "undefined") return;
  const list = read();
  if (list.includes(gameId)) return;
  list.push(gameId);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function resetTutorialSeen(gameId: string) {
  if (typeof window === "undefined") return;
  const list = read().filter((id) => id !== gameId);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/** The games whose rules were read here. The welcome isn't a game. */
export const gamesOpened = () => read().filter((id) => id !== "intro");

/** True once this device has played a game or read a game's rules. */
export const hasPlayedBefore = () => gamesOpened().length > 0 || recentGames().length > 0;

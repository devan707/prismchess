import { chestOf, levelsOf, questOf, type Level } from "./quests";

/** A won quest whose chest isn't on the player's page yet: no account, or it didn't get through. */
export interface Win {
  quest: string;
  level: Level;
  /** Every move of the raid. The server goes over them. */
  moves: number[];
  /** How long it took, if the device knows. */
  ms?: number | null;
}

/** Longer than any raid, and the most the server looks at. */
export const MOST_MOVES = 800;
const KEY = "pc:questWins";

export function waitingWins(): Win[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(all)) return [];
    return all.filter((w) => questOf(w?.quest) && levelsOf(w.quest).includes(w.level) && Array.isArray(w.moves));
  } catch {
    return [];
  }
}

const same = (a: Pick<Win, "quest" | "level">, b: Pick<Win, "quest" | "level">) => a.quest === b.quest && a.level === b.level;

function store(wins: Win[]): boolean {
  try {
    if (wins.length) localStorage.setItem(KEY, JSON.stringify(wins));
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

/** One for each level: the newest. False when this browser won't store anything. */
export const setWaitingWin = (win: Win): boolean => store([...waitingWins().filter((w) => !same(w, win)), win]);
export const dropWaitingWin = (win: Pick<Win, "quest" | "level">): void => void store(waitingWins().filter((w) => !same(w, win)));

export const chestOfWin = (w: Pick<Win, "quest" | "level">) => chestOf(w.quest, w.level);

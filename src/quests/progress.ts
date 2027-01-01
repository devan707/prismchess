import { useEffect, useState } from "react";
import { myBadges } from "./keep";
import { badgesHere, bringOldRaid, hasPlayedQuest, levelsWon, QUESTS, underway, type Level } from "./quests";
import { syncSaves } from "./saves";
import { waitingWins } from "./wins";

export interface QuestProgress {
  /** The levels won of each quest, on the account or still waiting on this device. */
  won: Record<string, Level[]>;
  /** The quests somebody is in the middle of. */
  begun: string[];
  /** Attempts played, including ones that ended without a win. */
  played: string[];
  /** False while a slow connection keeps the account waiting, so nothing gets called closed too soon. */
  sure: boolean;
}

function here(badges: string[], sure: boolean): QuestProgress {
  const waiting = waitingWins();
  return {
    won: Object.fromEntries(QUESTS.map((q) => {
      const on = levelsWon(q.id, badges), off = waiting.filter((w) => w.quest === q.id).map((w) => w.level);
      return [q.id, [...new Set([...on, ...off])]];
    })),
    begun: QUESTS.filter((q) => underway(q.id)).map((q) => q.id),
    played: QUESTS.filter((q) => hasPlayedQuest(q.id)).map((q) => q.id),
    sure,
  };
}

/** Null until it's known, which is right away without an account. */
export function useQuestProgress(): QuestProgress | null {
  const [progress, setProgress] = useState<QuestProgress | null>(null);
  useEffect(() => {
    let alive = true;
    for (const q of QUESTS) bringOldRaid(q.id);
    const show = (badges: string[], sure = true) => { if (alive) setProgress(here(badges, sure)); };
    // A slow connection shows what this device knows first, and the rest when it comes.
    const slow = setTimeout(() => show(badgesHere(), false), 1500);
    // What was begun on another device counts as begun here. It isn't worth waiting long for.
    const begun = Promise.race([syncSaves(() => alive).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    Promise.all([myBadges().catch(badgesHere), begun]).then(([b]) => show(b)).finally(() => clearTimeout(slow));
    return () => { alive = false; clearTimeout(slow); };
  }, []);
  return progress;
}
